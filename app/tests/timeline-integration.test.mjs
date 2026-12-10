import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pageSchema} from '../src/lib/content-schema.ts';
import {getHomepageBlocks} from '../src/lib/home-builder.ts';
import {visibleServiceSections} from '../src/lib/service-sections.ts';
import {timelineSectionSchema} from '../src/lib/timeline.ts';
import demo from '../src/design-system/timeline.json' with {type:'json'};
import showcase from '../src/design-system/timeline-showcase.json' with {type:'json'};
import comparison from '../src/design-system/data-comparison.json' with {type:'json'};
const read=slug=>JSON.parse(readFileSync(new URL('../src/content/pages/'+slug+'.json',import.meta.url),'utf8'));

test('showcase media and captions survive all existing page dispatch paths',()=>{
 for(const slug of ['home','seo','personvern']){
  const source=read(slug);source.sections.push(structuredClone(showcase));
  const page=pageSchema.parse(source),sections=slug==='home'?getHomepageBlocks(page):visibleServiceSections(page);
  assert.deepEqual(sections.find(s=>s.id===showcase.id).timeline,timelineSectionSchema.parse(showcase).timeline);
 }
});

test('homepage normalization preserves width on comparison and listing sections',()=>{
 const source=read('home');
 const pageList={_block:'pageList',id:'page-list-width',heading:'Innholdsliste',sectionWidth:'golden',pageList:{source:'articles'}};
 source.sections.push(pageList,{...comparison,sectionWidth:'golden'});
 const blocks=getHomepageBlocks(pageSchema.parse(source));
 assert.equal(blocks.find(section=>section.id===pageList.id).sectionWidth,'golden');
 assert.equal(blocks.find(section=>section.id===comparison.id).sectionWidth,'golden');
});

test('timeline resolves on service, ordinary and collection-parsed home pages with stable order and visibility',()=>{
 for(const slug of ['seo','personvern','home']){
  const source=read(slug);source.sections.push({...structuredClone(demo),sectionWidth:'golden'});
  const parsed=pageSchema.parse(source),sections=slug==='home'?getHomepageBlocks(parsed):visibleServiceSections(parsed);
  assert.deepEqual(sections.at(-1).timeline,timelineSectionSchema.parse(demo).timeline);
  assert.equal(sections.at(-1).sectionWidth,'golden');
  const duplicate=structuredClone(source);duplicate.sections.push(structuredClone(demo));assert.equal(pageSchema.safeParse(duplicate).success,false);
  const malformed=structuredClone(source);malformed.sections.at(-1).timeline.items=[];assert.equal(pageSchema.safeParse(malformed).success,false);
  source.sections.at(-1).visibility='hidden';
  const hidden=pageSchema.parse(source),visible=slug==='home'?getHomepageBlocks(hidden).filter(s=>s.visibility!=='hidden'):visibleServiceSections(hidden);
  assert.equal(visible.some(s=>s.id===demo.id),false);
 }
 const source=read('seo');source.sections.push({...structuredClone(demo),body:['Mixed model']});assert.equal(pageSchema.safeParse(source).success,false);
});

test('the authored SEO timeline preserves source order and width',()=>{
 const source=read('seo'),parsed=pageSchema.parse(source),index=parsed.sections.findIndex(s=>s.id==='seo-ukeplan');
 assert.ok(index>0);
 const authoredIndex=source.sections.findIndex(s=>s.id==='seo-ukeplan');
 assert.equal(parsed.sections[index-1].id,source.sections[authoredIndex-1].id);
 const sourceIndex=source.sections.findIndex(s=>s.id==='seo-ukeplan');assert.equal(parsed.sections[index+1].id,source.sections[sourceIndex+1].id);
 const authored=source.sections.find(s=>s.id==='seo-ukeplan');assert.deepEqual(parsed.sections[index].timeline,timelineSectionSchema.parse(authored).timeline);
 assert.equal(parsed.sections[index].sectionWidth,'golden');
 assert.equal(parsed.sections[index].timeline.layout,'split');
});
