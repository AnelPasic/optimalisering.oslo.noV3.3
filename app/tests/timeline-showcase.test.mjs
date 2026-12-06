import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import YAML from 'yaml';
import {timelineSectionSchema} from '../src/lib/timeline.ts';
import demo from '../src/design-system/timeline.json' with {type:'json'};
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const cms=YAML.parse(read(existsSync(new URL('../../.pages.yml',import.meta.url))?'../../.pages.yml':'../.pages.yml'));

test('showcase accepts safe optional card media, crop and caption; clear and reorder preserve content',()=>{
 const source=structuredClone(demo);source.timeline.layout='showcase';
 source.timeline.items[0].image=[{src:'/images/cards/example.svg',alt:'An illustrative checklist',positionX:25,positionY:75}];
 source.timeline.items[0].caption='**Illustration**, not live data.';
 const parsed=timelineSectionSchema.parse(source);
 assert.equal(parsed.timeline.items[0].image.src,'/images/cards/example.svg');
 assert.equal(parsed.timeline.items[0].image.positionY,75);
 assert.equal(parsed.timeline.items[0].caption,source.timeline.items[0].caption);
 source.timeline.items.reverse();assert.equal(timelineSectionSchema.parse(source).timeline.items.at(-1).image.positionX,25);
 source.timeline.items.at(-1).image=[];source.timeline.items.at(-1).caption='';
 const cleared=timelineSectionSchema.parse(source).timeline.items.at(-1);
 assert.equal(cleared.image,undefined);assert.equal(cleared.caption,undefined);
});

test('showcase rejects remote/traversing images, missing alt, multiple images and invalid crop values',()=>{
 for(const image of [
  [{src:'https://example.com/image.png',alt:'Image'}],
  [{src:'/images/cards/../private.svg',alt:'Image'}],
  [{src:'/images/cards/image.svg',alt:''}],
  [{src:'/images/cards/image.svg',alt:'Image',positionX:101}],
  Array(2).fill({src:'/images/cards/image.svg',alt:'Image'}),
 ]){
  const source=structuredClone(demo);source.timeline.layout='showcase';source.timeline.items[0].image=image;
  assert.equal(timelineSectionSchema.safeParse(source).success,false);
 }
});

test('CMS reuses the Card media contract and serializes new fields without touching existing layouts',()=>{
 const fields=cms.components.timelineSection.fields.find(f=>f.name==='timeline').fields;
 assert.ok(fields.find(f=>f.name==='layout').options.values.some(v=>v.name==='showcase'));
 const items=fields.find(f=>f.name==='items').fields;
 assert.equal(items.find(f=>f.name==='image').component,'cardImage');
 assert.equal(items.find(f=>f.name==='caption').component,'editorialMarkdown');
 const source=structuredClone(demo);source.timeline.layout='showcase';
 Object.assign(source.timeline.items[0],{image:[{src:'/images/cards/example.svg',alt:'Illustration'}],caption:'Demo'});
 const saved={...source,timeline:{...source.timeline,items:source.timeline.items.map(item=>Object.fromEntries(items.filter(f=>item[f.name]!==undefined).map(f=>[f.name,item[f.name]])))}};
 assert.deepEqual(timelineSectionSchema.parse(JSON.parse(JSON.stringify(saved))),timelineSectionSchema.parse(source));
 for(const layout of ['split','alternating','compact'])assert.equal(timelineSectionSchema.parse({...demo,timeline:{...demo.timeline,layout}}).timeline.layout,layout);
});
