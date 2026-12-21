import {sectionRecords} from './helpers/pages-cms-json.ts';
import {homepageBlockEditor} from './helpers/pages-cms-json.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import YAML from 'yaml';
import { pageSchema } from '../src/lib/content-schema.ts';
import { resolveHeadingAlignment, headingAlignValues } from '../src/lib/heading-alignment.ts';
import { cmsJsonSave, entryForFile, resolveField, assertPreservedContent, localHomeFixture } from './helpers/pages-cms-json.ts';

const cms=YAML.parse(readFileSync('../.pages.yml','utf8'));
const load=(name:string)=>name==='home'?localHomeFixture():JSON.parse(readFileSync(`src/content/pages/${name}.json`,'utf8'));

test('effective alignment gives explicit choices priority and keeps the homepage form model unchanged',()=>{
  assert.deepEqual(headingAlignValues,['default','center','left']);
  const defaults={first:'left',second:'default',fifth:'center'} as const;
  assert.equal(resolveHeadingAlignment('default',defaults.first),'left');
  assert.equal(resolveHeadingAlignment('center',defaults.first),'center');
  assert.equal(resolveHeadingAlignment('left',defaults.fifth),'left');
  assert.equal(resolveHeadingAlignment(undefined,defaults.second),'center');
  assert.equal(resolveHeadingAlignment('default'),'center');
  const model=homepageBlockEditor(cms,'assessment').fields.find((f:any)=>f.name==='section');
  assert.ok(!model.fields.some((f:any)=>['headingAlign','surface'].includes(f.name)));
});

test('section heading alignment accepts Standard, Sentrert and Venstrestilt',()=>{
  for(const value of ['default','center','left',undefined,'',null]){
    const home=load('home');sectionRecords(home).find((s:any)=>s.id==='cms-local-fixture').headingAlign=value;
    assert.equal(pageSchema.parse(home).sections.find(s=>s.id==='cms-local-fixture')!.headingAlign,value || 'default');
  }
  for(const value of ['right','justify','left extra','text-left','#fff',0,{},[]]){
    const home=load('home');sectionRecords(home).find((s:any)=>s.id==='cms-local-fixture').headingAlign=value;
    assert.equal(pageSchema.safeParse(home).success,false,JSON.stringify(value));
  }
});

test('ordinary and protected CMS heading models use the same select directly after the heading',()=>{
  for(const name of ['sectionContent','sectionProtected']){
    const fields=cms.components[name].fields, index=fields.findIndex((f:any)=>f.name==='heading');
    const field=resolveField(fields[index+1],cms.components);
    assert.equal(field.name,'headingAlign');assert.equal(field.type,'select');assert.equal(field.label,'Overskriftsjustering');
    assert.equal(field.description,'Standard følger justeringen for seksjonens plassering under Tema og utseende.');
    assert.deepEqual(field.options.values,[{name:'default',label:'Standard'},{name:'center',label:'Sentrert'},{name:'left',label:'Venstrestilt'}]);
  }
  assert.ok(!cms.components.sectionProtected.fields.some((f:any)=>f.name==='surface'));
  assert.ok(!JSON.stringify(cms.components.sectionProtected).includes('Boksfarge'));
});

test('CMS Center/Left save and restore preserve unrelated section, card, surface and commercial fields',()=>{
  for(const name of ['home','synlighet','seo']){
    const original=load(name),entry=entryForFile(cms,`app/src/content/pages/${name}.json`);
    const target=(p:any,index:any)=>name==='home'?sectionRecords(p).find((s:any)=>s.id==='cms-local-fixture'):p.sections[index];
    const localIndexes=sectionRecords(original).flatMap((section,index)=>section._block==='content'?[index]:[]);
    assert.ok(localIndexes.length,name);
    const targets=name==='home'?['local']:name==='synlighet'?[localIndexes[0],localIndexes.at(-1)!]:[localIndexes[0]];
    for(const index of targets){
      const form=structuredClone(original);target(form,index).headingAlign='left';
      const saved=JSON.parse(cmsJsonSave(original,form,entry,cms));assertPreservedContent(form,saved);assertPreservedContent(pageSchema.parse(form),pageSchema.parse(saved));
      assert.equal(pageSchema.parse(saved).sections.find(s=>s.id===target(form,index).id)!.headingAlign,'left');
      target(form,index).headingAlign='center';const restored=JSON.parse(cmsJsonSave(saved,form,entry,cms));assertPreservedContent(form,restored);
      assert.equal(pageSchema.parse(restored).sections.find(s=>s.id===target(form,index).id)!.headingAlign,'center');
      const originalForm=structuredClone(original);target(originalForm,index).headingAlign??='';const exact=JSON.parse(cmsJsonSave(restored,originalForm,entry,cms));assertPreservedContent(original,exact);
      const invalid=structuredClone(original);target(invalid,index).headingAlign='justify';assert.throws(()=>cmsJsonSave(original,invalid,entry,cms));
    }
  }
});

test('protected heading alignment does not grant surface overrides',()=>{
  const service=load('konvertering');
  const section={_block:'protected',id:'sjekk-intro',heading:'Gratis sjekk',headingAlign:'left'};
  service.sections.push(section);
  assert.equal(pageSchema.safeParse(service).success,true);
  service.sections[service.sections.length-1]={...section,surface:'info'};
  assert.equal(pageSchema.safeParse(service).success,false);
});
