import test from 'node:test';
import {renderRedirects} from '../scripts/site-redirects.mjs';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import YAML from 'yaml';
import {projectSelectedLinks,safeCmsHref} from '../src/lib/cms-link-choice.ts';
import {pageSchema} from '../src/lib/content-schema.ts';
import {pageFilePaths,loadPageFile} from './helpers/page-sources.ts';
const page=(name:string)=>loadPageFile(name+'.json');
test('Existing page JSON records stay valid and are never mutated',()=>{
 const files=pageFilePaths();
 assert.ok(files.length>=17);
 for(const file of files){const p=loadPageFile(file),before=structuredClone(p);
  const parsed=pageSchema.safeParse(p);assert.equal(parsed.success,true,file+': '+(parsed.success?'':JSON.stringify(parsed.error.issues.slice(0,3))));
  assert.deepEqual(p,before,file);
 }
});
test('selected URLs override only runtime href, manual fallback remains untouched',()=>{
 const input={label:'Les mer',href:'/om/',suggestedHref:'/kontakt/'};
 assert.deepEqual(projectSelectedLinks(input),{label:'Les mer',href:'/kontakt/'});
 assert.equal(input.href,'/om/');
 assert.deepEqual(projectSelectedLinks({...input,suggestedHref:''}),{label:'Les mer',href:'/om/'});
 assert.deepEqual(projectSelectedLinks({label:'Les mer',href:'https://example.org/article'}),{label:'Les mer',href:'https://example.org/article'});
 for(const unsafe of ['javascript:alert(1)','data:text/html,x','//evil.test','https://user:pass@example.org','/bad\\path']){
  assert.equal(safeCmsHref(unsafe),false,unsafe);
  assert.throws(()=>projectSelectedLinks({href:'/om/',suggestedHref:unsafe}),/Invalid selected CMS URL/);
 }
 assert.equal(safeCmsHref('/#sjekk'),true);
 assert.equal(safeCmsHref('#sjekk'),true);
 assert.equal(safeCmsHref('https://example.org/'),true);
});
test('Home Hero stored href remains unchanged after selected CMS projection',()=>{
 const home=page('home'),modified=structuredClone(home);
 modified.hero.primaryCta={...modified.hero.primaryCta,suggestedHref:'/kontakt/'};
 const parsed=pageSchema.parse(modified);
 const hero=parsed.hero;
 assert.ok(hero && 'primaryCta' in hero,'Homepage must have a typed Hero CTA');
 assert.equal(hero.primaryCta.href,'/kontakt/');
 assert.equal(home.hero.primaryCta.href,modified.hero.primaryCta.href);
 assert.equal(Object.hasOwn(hero.primaryCta,'suggestedHref'),false);
});
test('URL suggestions are canonical, generated and in sync',()=>{
 const run=spawnSync(process.execPath,['scripts/sync-cms-url-options.mjs','--check'],{cwd:new URL('..',import.meta.url),encoding:'utf8'});
 assert.equal(run.status,0,run.stderr||run.stdout);
 const yaml=readFileSync(new URL('../../.pages.yml',import.meta.url),'utf8').replaceAll('\r\n','\n');
 assert.match(yaml,/name: suggestedHref\n\s+label: Velg side eller snarvei\n\s+component: cmsSuggestedHref/);
 assert.match(yaml,/name: href\n\s+label: Manuell URL/);
});

test('CMS links use the canonical AIO page and legacy paths redirect directly',()=>{
 const aio=page('aio-optimalisering');
 const config=YAML.parse(readFileSync(new URL('../../.pages.yml',import.meta.url),'utf8'));
 const urlChoices=config.components.cmsSuggestedHref.options.values;
 const pageChoices=config.components.pageListPageReference.options.values;
 assert.ok(urlChoices.some((value:{name:string})=>value.name==='/'+aio.slug+'/'));
 assert.ok(pageChoices.some((value:{name:string})=>value.name===aio.slug));
 assert.ok(!urlChoices.some((value:{name:string})=>value.name==='/ai-synlighet/'));
 assert.ok(!pageChoices.some((value:{name:string})=>value.name==='ai-synlighet'));
 const redirects=renderRedirects(JSON.parse(readFileSync(new URL('../src/content/site-chrome/redirects.json',import.meta.url),'utf8')),'https://optimalisering.oslo.no')
  .split(/\r?\n/u).map(line=>line.trim().split(/\s+/u));
 for(const legacy of ['/ai-synlighet','/ai-synlighet/','/ai-synlighet.html','/seo-ai-sok','/seo-ai-sok/','/seo-ai-sok.html']){
  assert.deepEqual(redirects.filter(([source])=>source===legacy),[[legacy,'/'+aio.slug+'/','301']]);
 }
});

test('CRO menus, CMS choices and legacy redirects use the same canonical route', () => {
 const cro=page('konvertering');
 const canonical='/konverteringsoptimalisering/';
 const legacy=['/konvertering','/konvertering/','/konvertering.html','/konverteringsoptimalisering',
  '/konverteringsoptimalisering.html','/nettsideoptimalisering','/nettsideoptimalisering/','/nettsideoptimalisering.html'];
 assert.equal('/'+cro.slug+'/',canonical);
 const read=(path:string)=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
 const config=YAML.parse(readFileSync(new URL('../../.pages.yml',import.meta.url),'utf8'));
 const urlChoices=config.components.cmsSuggestedHref.options.values.map((choice:{name:string})=>choice.name);
 const pageChoices=config.components.pageListPageReference.options.values.map((choice:{name:string})=>choice.name);
 assert.ok(urlChoices.includes(canonical)&&!urlChoices.includes('/konvertering/'));
 assert.ok(pageChoices.includes(cro.slug)&&!pageChoices.includes('konvertering'));
 const header=read('../src/content/site-chrome/header.json');
 assert.ok(header.navigation.some((entry:{ href?:string; suggestedHref?:string })=>entry.href===canonical&&entry.suggestedHref===canonical));
 const redirects=renderRedirects(read('../src/content/site-chrome/redirects.json'),'https://optimalisering.oslo.no').split('\n');
 for(const path of legacy) assert.ok(redirects.includes(path+' '+canonical+' 301'),path);
 assert.ok(!redirects.some(line=>line.startsWith(canonical+' ')));
});

test('CMS keeps manual fallback whenever a suggested link is selected',()=>{
 const om=page('om');
 assert.deepEqual(om.hero.primaryCta,{label:'Få 3 gratis funn',href:'/vurdering/',suggestedHref:'/#sjekk'});
 const selected=pageSchema.parse(om).hero;
 assert.ok(selected && 'primaryCta' in selected,'Om has a native Hero CTA');
 assert.equal(selected.primaryCta.href,'/#sjekk');
 const cleared=structuredClone(om);
 delete cleared.hero.primaryCta.suggestedHref;
 const restored=pageSchema.parse(cleared).hero;
 assert.ok(restored && 'primaryCta' in restored,'Om Hero CTA remains valid after clearing the choice');
 assert.equal(restored.primaryCta.href,'/vurdering/');
 assert.deepEqual(om.hero.primaryCta,{label:'Få 3 gratis funn',href:'/vurdering/',suggestedHref:'/#sjekk'});
 for(const manualHref of [undefined,'']){
  assert.equal(projectSelectedLinks({label:'Demo',href:manualHref,suggestedHref:'/kontakt/'}).href,'/kontakt/');
 }
 assert.throws(()=>projectSelectedLinks({href:'javascript:alert(1)',suggestedHref:'/kontakt/'}),/Invalid manual CMS URL/);
 assert.deepEqual(projectSelectedLinks({heading:'Info',suggestedHeadingHref:'/om/'}),{heading:'Info',headingHref:'/om/'});
 const withoutFallback=structuredClone(om);
 withoutFallback.hero.secondaryCta={label:'Les mer',suggestedHref:'/kontakt/'};
 const hero=pageSchema.parse(withoutFallback).hero;
 assert.ok(hero && 'secondaryCta' in hero);
 assert.equal(hero.secondaryCta?.href,'/kontakt/');
});
