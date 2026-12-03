import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pageSchema} from '../src/lib/content-schema.ts';
import {getHomepageBlocks} from '../src/lib/home-builder.ts';
import {visibleServiceSections} from '../src/lib/service-sections.ts';
import {timelineSectionSchema} from '../src/lib/timeline.ts';
import demo from '../src/design-system/timeline.json' with {type:'json'};
const read=slug=>JSON.parse(readFileSync(new URL('../src/content/pages/'+slug+'.json',import.meta.url),'utf8'));

test('timeline resolves on service, ordinary and collection-parsed home pages with stable order and visibility',()=>{
 for(const slug of ['seo','personvern','home']){
  const source=read(slug);source.sections.push(structuredClone(demo));
  const parsed=pageSchema.parse(source),sections=slug==='home'?getHomepageBlocks(parsed):visibleServiceSections(parsed);
  assert.deepEqual(sections.at(-1).timeline,timelineSectionSchema.parse(demo).timeline);
  const duplicate=structuredClone(source);duplicate.sections.push(structuredClone(demo));assert.equal(pageSchema.safeParse(duplicate).success,false);
  const malformed=structuredClone(source);malformed.sections.at(-1).timeline.items=[];assert.equal(pageSchema.safeParse(malformed).success,false);
  source.sections.at(-1).visibility='hidden';
  const hidden=pageSchema.parse(source),visible=slug==='home'?getHomepageBlocks(hidden).filter(s=>s.visibility!=='hidden'):visibleServiceSections(hidden);
  assert.equal(visible.some(s=>s.id===demo.id),false);
 }
 const source=read('seo');source.sections.push({...structuredClone(demo),body:['Mixed model']});assert.equal(pageSchema.safeParse(source).success,false);
});

test('the authored SEO timeline follows comparison Stats and preserves the next existing section',()=>{
 const source=read('seo'),parsed=pageSchema.parse(source),index=parsed.sections.findIndex(s=>s.id==='seo-ukeplan');
 assert.ok(index>0);assert.equal(parsed.sections[index-1]._block,'dataComparison');assert.equal(parsed.sections[index+1].id,'seo-tjenester');
 const authored=source.sections.find(s=>s.id==='seo-ukeplan');assert.deepEqual(parsed.sections[index].timeline,timelineSectionSchema.parse(authored).timeline);
 assert.match(authored.timeline.items.at(-1).body,/SeoTool\.no/);
});
