import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pageSchema} from '../src/lib/content-schema.ts';
import {getHomepageBlocks} from '../src/lib/home-builder.ts';
import {visibleServiceSections} from '../src/lib/service-sections.ts';
import {timelineSectionSchema} from '../src/lib/timeline.ts';
import demo from '../src/design-system/timeline.json' with {type:'json'};
import comparison from '../src/design-system/data-comparison.json' with {type:'json'};
const read=slug=>JSON.parse(readFileSync(new URL('../src/content/pages/'+slug+'.json',import.meta.url),'utf8'));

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
 const source=read('seo');
 const parsed=pageSchema.parse(source);
 const authored=source.sections.filter(section=>section._block==='timeline');
 const actual=parsed.sections.filter(section=>section._block==='timeline').map(({body,layout,...section})=>section);
 assert.ok(authored.some(section=>section.id==='seo-ukeplan'));
 assert.deepEqual(actual,authored.map(section=>timelineSectionSchema.parse(section)));
 const anchor=section=>section.id??section.element??section.entry;
 for(const section of authored){
  assert.equal(parsed.sections.findIndex(row=>anchor(row)===section.id),
    source.sections.findIndex(row=>anchor(row)===section.id),section.id);
 }
});
