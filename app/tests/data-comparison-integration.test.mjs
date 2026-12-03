import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import YAML from 'yaml';
import {dataComparisonSectionSchema} from '../src/lib/data-comparison.ts';
import demo from '../src/design-system/data-comparison.json' with {type:'json'};
import {pageSchema} from '../src/lib/content-schema.ts';
import {getHomepageBlocks} from '../src/lib/home-builder.ts';
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const cms=YAML.parse(read('../../.pages.yml'));
test('CMS fields can save/reopen every authored comparison field without duplicating labels',()=>{
 const field=cms.components.dataComparisonSection;
 const payload=field.fields.find(field=>field.name==='dataComparison');
 const project=(fields,value)=>Object.fromEntries(fields.filter(field=>value[field.name]!==undefined).map(field=>[field.name,field.fields?(Array.isArray(value[field.name])?value[field.name].map(v=>project(field.fields,v)):project(field.fields,value[field.name])):value[field.name]]));
 const authored=structuredClone(demo);authored.intro='En introduksjon med æ, ø og å.';authored.dataComparison.options[0].description='Valgfri beskrivelse';authored.dataComparison.sources=[{label:'Dokumentasjon',href:'https://example.com/kilde'}];
 const statFields={iconName:'chart-line',textColor:'primary',iconColor:'secondary',image:[{src:'/images/cards/stat.svg',alt:'Illustrasjon av et nøkkeltall',positionX:25,positionY:70}]};
 Object.assign(authored.dataComparison.summary[0],statFields);
 Object.assign(authored.dataComparison.rows[0].values[0],statFields);
 const values=payload.fields.find(field=>field.name==='rows').fields.find(field=>field.name==='values');
 assert.equal(values.fields.some(field=>field.name==='label'),false);
 const dir=mkdtempSync(join(tmpdir(),'mws-comparison-roundtrip-'));
 try{
  const serialized={_block:'dataComparison',...project(field.fields,authored)};
  writeFileSync(join(dir,'page.json'),JSON.stringify({sections:[serialized]}));
  const reopened=JSON.parse(readFileSync(join(dir,'page.json'),'utf8')).sections[0];
  assert.deepEqual(dataComparisonSectionSchema.parse(reopened),dataComparisonSectionSchema.parse(authored));
 }finally{rmSync(dir,{recursive:true,force:true});}
 let lists=0;const visited=new Set();
 function visit(value){if(!value||typeof value!=='object'||visited.has(value))return;visited.add(value);
  if(value.blockKey==='_block'&&value.blocks?.some(block=>block.name==='pageList')){assert.ok(value.blocks.some(block=>block.name==='dataComparison'));lists++;}
  for(const child of Object.values(value))if(Array.isArray(child))child.forEach(visit);else visit(child);
 }visit(cms);assert.ok(lists>0);
});

test('all page families resolve comparison data, including a collection-parsed homepage',()=>{
 const source=JSON.parse(read('../src/content/pages/seo.json'));
 const section=source.sections.find(section=>section._block==='dataComparison');
 const page=pageSchema.parse(source);
 assert.deepEqual(page.sections.find(s=>s.id===section.id).dataComparison,dataComparisonSectionSchema.parse(section).dataComparison);
 assert.ok(page.sections.findIndex(s=>s.id==='seo-tjenester')>page.sections.findIndex(s=>s.id===section.id));
 const home=JSON.parse(read('../src/content/pages/home.json'));home.sections.push(structuredClone(demo));
 const parsedHome=pageSchema.parse(home);
 assert.equal(getHomepageBlocks(parsedHome).at(-1)._block,'dataComparison');
 const duplicate=structuredClone(source);duplicate.sections.push(section);
 assert.equal(pageSchema.safeParse(duplicate).success,false);
 const malformed=structuredClone(source);malformed.sections.find(s=>s._block==='dataComparison').dataComparison.rows[0].values.pop();
 assert.equal(pageSchema.safeParse(malformed).success,false);
});
