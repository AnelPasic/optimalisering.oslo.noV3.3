import {sectionRecords} from './helpers/pages-cms-json.ts';
import {homepageBlockEditor} from './helpers/pages-cms-json.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import YAML from 'yaml';
import {pageFilePaths} from './helpers/page-sources.ts';
import { pageSchema } from '../src/lib/content-schema.ts';
import { surfaceAttribute, surfaceValues } from '../src/lib/surface.ts';
import { cmsJsonSave, entryForFile, resolveField, assertPreservedContent, localHomeFixture } from './helpers/pages-cms-json.ts';

const values = ['default','base-100','base-200','base-300','primary','secondary','accent','neutral','info','success','warning','error'];
const labels = values.map(value=>value==='default'?'Standard':value+' '+(value.startsWith('base-')?'base-content':value+'-content'));
const cms = YAML.parse(readFileSync('../.pages.yml','utf8'));
const pages = pageFilePaths().map(file=>({file, page:file==='home.json'?localHomeFixture():JSON.parse(readFileSync(`src/content/pages/${file}`,'utf8'))}));
const home = pages.find(p=>p.file==='home.json')!.page;
const model = (entry:any, name:string) => resolveField(entry.fields.find((f:any)=>f.name===name),cms.components);

test('renderer mapping validates the shared enum and suppresses default/protected/invalid values',()=>{
  assert.deepEqual(surfaceValues,values);
  for(const value of values)assert.equal(surfaceAttribute(value),value==='default'?undefined:value);
  for(const value of [undefined,null,'','#fff','surface-dark','dark extra',{},42])assert.equal(surfaceAttribute(value),undefined);
  for(const value of values)assert.equal(surfaceAttribute(value,true),undefined);
});

test('ordinary section and item surfaces accept the approved values',()=>{
  for(const value of values){const p=structuredClone(home);sectionRecords(p).find((s:any)=>s.id==='cms-local-fixture').surface=value;sectionRecords(p).find((s:any)=>s.id==='cms-local-fixture').items[0].surface=value;const parsed=pageSchema.parse(p);assert.equal(sectionRecords(parsed).find(s=>s.id==='cms-local-fixture')!.surface,value);assert.equal(sectionRecords(parsed).find(s=>s.id==='cms-local-fixture')!.items![0].surface,value);}
  for(const value of ['#ffffff','surface-dark','dark extra','info; color:red',42,{},[]]){
    for(const level of ['section','item']){const p=structuredClone(home);(level==='section'?sectionRecords(p).find((s:any)=>s.id==='cms-local-fixture'):sectionRecords(p).find((s:any)=>s.id==='cms-local-fixture').items[0]).surface=value;assert.equal(pageSchema.safeParse(p).success,false,`${level}: ${JSON.stringify(value)}`);}
  }
});

test('missing, cleared and explicit default choices preserve automatic styling',()=>{
  for(const value of [undefined,null,'','default']){const p=structuredClone(home);sectionRecords(p).find((s:any)=>s.id==='cms-local-fixture').surface=value;sectionRecords(p).find((s:any)=>s.id==='cms-local-fixture').items[0].surface=value;const parsed=pageSchema.parse(p);assert.equal(sectionRecords(parsed).find(s=>s.id==='cms-local-fixture')!.surface,'default');assert.equal(sectionRecords(parsed).find(s=>s.id==='cms-local-fixture')!.items![0].surface,'default');}
});

test('all page editors have separate ordinary/protected models and one reusable select',()=>{
  const select=cms.components.surfaceChoice;
  assert.equal(select.type,'select');assert.deepEqual(select.options.values.map((v:any)=>v.name),values);assert.deepEqual(select.options.values.map((v:any)=>v.label),labels);
  for(const {file} of pages){
    const entry=entryForFile(cms,'app/src/content/pages/'+file),field=model(entry,'sections');
    assert.equal(field.type,'block',file);assert.equal(field.blockKey,'_block',file);
    const normal=resolveField(field.blocks.find((block:any)=>block.name==='content'),cms.components);
    assert.equal(model(normal,'surface').label,'Seksjonsfarge',file);
    assert.equal(model(normal,'surface').type,'select',file);
    assert.equal(model(model(normal,'items'),'surface').label,'Boksfarge',file);
    assert.equal(model(normal,'id').required,true,file);
    assert.notEqual(model(normal,'id').readonly,true,file);
    const protectedBlock=field.blocks.find((block:any)=>block.name==='protected');
    if(protectedBlock){
      const locked=resolveField(protectedBlock,cms.components);
      assert.ok(!locked.fields.some((f:any)=>f.name==='surface'),file);
      assert.ok(!model(locked,'items').fields.some((f:any)=>f.name==='surface'),file);
      assert.equal(model(locked,'id').readonly,true,file);
    }
    const global=resolveField(field.blocks.find((block:any)=>block.name==='global'),cms.components);
    assert.ok(!global.fields.some((f:any)=>['surface','items','headingAlign'].includes(f.name)),file);
  }
  const form=homepageBlockEditor(cms,'assessment').fields.find((f:any)=>f.name==='section');
  assert.ok(!form.fields.some((f:any)=>['surface','headingAlign'].includes(f.name)));
  const proof=entryForFile(cms,'app/src/content/global-elements/resultater.json');
  assert.ok(!JSON.stringify(proof).includes('surfaceChoice'));
  const terminology=cms.content.find((e:any)=>e.name==='terminology');
  assert.deepEqual(model(model(terminology,'hero'),'surface').options.values,select.options.values);
});

test('protected CTA/form rows cannot acquire a surface or be retyped as content',()=>{
  for(const slug of ['home','synlighet','konverteringsoptimalisering']){
    const original=structuredClone(pages.find(p=>p.page.slug===slug)!.page);
    if (slug==='konverteringsoptimalisering') {
      // Legacy local rows still use the protected model if a site restores one.
      original.sections.push({_block:'protected',id:'sjekk-intro',heading:'Gratis sjekk'});
      assert.equal(pageSchema.safeParse(original).success,true);
    }
    const target=(p:any)=>sectionRecords(p).find((s:any)=>slug==='konverteringsoptimalisering'?s._block==='protected'&&s.id==='sjekk-intro':s.element==='sjekk');
    assert.ok(target(original),slug);
    for(const value of ['base-100','base-200','info','base-300','secondary']){const p=structuredClone(original);target(p).surface=value;assert.equal(pageSchema.safeParse(p).success,false);}
    const p=structuredClone(original);target(p)._block='content';assert.equal(pageSchema.safeParse(p).success,false);
  }
  const p=structuredClone(home);sectionRecords(p).find((s:any)=>s.id==='cms-local-fixture')._block='protected';assert.equal(pageSchema.safeParse(p).success,false);
});

test('CMS surface save and restore preserve every unrelated field, ID, order and link',()=>{
  for(const {file,page} of pages){
    const entry=entryForFile(cms,`app/src/content/pages/${file}`);
    for(const value of values){
      const form=structuredClone(page),section=sectionRecords(form).find((s:any)=>s.id==='cms-local-fixture');
      if(!section)continue;section.surface=value;if(section.items?.length)section.items[0].surface=value;
      const saved=JSON.parse(cmsJsonSave(page,form,entry,cms));assertPreservedContent(form,saved);assert.deepEqual(pageSchema.parse(saved),pageSchema.parse(form));
      const restored=JSON.parse(cmsJsonSave(saved,structuredClone(page),entry,cms));assertPreservedContent(page,restored);assert.deepEqual(pageSchema.parse(restored),pageSchema.parse(page));
    }
    const form=structuredClone(page),section=sectionRecords(form).find((s:any)=>s.id==='cms-local-fixture');if(section){section.surface='#fff';assert.throws(()=>cmsJsonSave(page,form,entry,cms));}
  }
});

test('historical H-019 migration adds only editor metadata; subsequent OWNER content edits remain allowed',()=>{
  const history=(ref:string,path:string)=>execFileSync('git',['show',ref+':'+path],{encoding:'utf8',cwd:'..'});
  const paths=execFileSync('git',['ls-tree','-r','--name-only','188478e','--','app/src/content/pages'],{encoding:'utf8',cwd:'..'}).trim().split(/\r?\n/).filter(path=>path.endsWith('.json'));
  assert.ok(paths.includes('app/src/content/pages/home.json'));
  assert.ok(paths.includes('app/src/content/pages/seo.json'));
  for(const path of paths){
    const original=JSON.parse(history('188478e',path)),migrated=JSON.parse(history('59b52bd',path));
    for(const section of migrated.sections)delete section._block;
    assert.deepEqual(migrated,original,path);
  }
});
