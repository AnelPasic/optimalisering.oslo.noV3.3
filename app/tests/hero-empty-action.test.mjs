import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {heroDefaultsSchema,resolveHeroDefaults} from '../src/lib/hero-defaults.ts';
import {pageSchema as schema} from '../src/lib/content-schema.ts';
import {resolvePageHero} from '../src/lib/page-hero.ts';
const source=JSON.parse(readFileSync(new URL('../src/content/pages/home.json',import.meta.url),'utf8'));
const defaults=heroDefaultsSchema.parse({primaryCta:{buttonStyle:'btn-secondary',iconName:'chart-bar'},secondaryCta:{buttonStyle:'btn-info',iconName:'presentation-chart'}});
test('clearing an optional Hero action in Pages CMS does not block the site build',()=>{
 for(const empty of [undefined,null,{}, {label:'',href:''}, {label:'  ',href:'  '}, {buttonStyle:'default'}, {buttonStyle:'btn-info',iconName:'chart-bar'}]){
  const page=structuredClone(source);page.hero.secondaryCta=empty;
  const bytes=JSON.stringify(page),parsed=schema.parse(page);
  assert.equal(parsed.hero.secondaryCta,undefined);
  assert.equal(resolveHeroDefaults(parsed.hero,defaults).secondaryCta,undefined,'global appearance must not create an empty action');
  assert.equal(JSON.stringify(page),bytes,'source content stays intact');
 }
});
test('partly entered or unsafe actions still fail validation',()=>{
 for(const invalid of [{label:'Read'},{href:'/kontakt/'},{label:'Read',href:'//other.example'},{iconName:'not-a-valid-icon'},{unexpected:'value'}]){
  const page=structuredClone(source);page.hero.secondaryCta=invalid;
  assert.equal(schema.safeParse(page).success,false,JSON.stringify(invalid));
 }
 const page=structuredClone(source);page.hero.secondaryCta={label:'Read',href:'/kontakt/',buttonStyle:'btn-info',iconName:'chart-bar'};
 assert.deepEqual(schema.parse(page).hero.secondaryCta,page.hero.secondaryCta);
 page.hero.primaryCta={};
 assert.equal(schema.safeParse(page).success,false,'the required primary action stays required');
});
test('the AIO Hero resolves its CMS copy, package selector and SeoTool actions',()=>{
 const raw=JSON.parse(readFileSync(new URL('../src/content/pages/aio-optimalisering.json',import.meta.url),'utf8'));
 const page=schema.parse(raw),view=resolvePageHero(page);
 assert.equal(page.slug,'aio-optimalisering');
 assert.equal(view.title,raw.hero.title);
 assert.equal(view.support,raw.hero.support);
 assert.equal(view.primaryCta.label,raw.hero.primaryCta.label);
 assert.equal(view.primaryCta.href,raw.hero.primaryCta.href);
 assert.match(view.primaryCta.href,/^\/(?:priser\/)?#priser$/);
 assert.equal(view.secondaryCta?.label,raw.hero.secondaryCta.label);
 assert.equal(view.secondaryCta?.href,'https://app.seotool.no');
 assert.equal(view.visual.kind,'image');
 assert.equal(view.visual.image.src,raw.hero.visual.image.src);
 assert.equal(view.visual.image.alt,raw.hero.visual.image.alt);
});
