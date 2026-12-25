import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {projectSelectedLinks} from '../src/lib/cms-link-choice.ts';
import {navigationLinkSchema} from '../src/lib/navigation.ts';
const source=JSON.parse(readFileSync(new URL('../src/content/site-chrome/header.json',import.meta.url),'utf8'));
const link={label:'Priser',href:'/priser/'};
test('empty optional mega fields from Pages CMS leave ordinary menu links intact',()=>{
 for(const mega of [undefined,{}, {columns:[]}, {columns:[],promo:{}}, {columns:[],promo:{cta:{}}}]){
  const raw={...link,mega},before=JSON.stringify(raw),parsed=navigationLinkSchema.parse(raw);
  assert.equal(parsed.mega,undefined);assert.equal(parsed.href,link.href);assert.equal(JSON.stringify(raw),before);
 }
});
test('all current saved menu entries validate and empty optional promo does not remove real columns',()=>{
 for(const raw of source.navigation)assert.equal(navigationLinkSchema.parse(projectSelectedLinks(raw)).label,raw.label);
 const actual=source.navigation.find(item=>item.presentation==='mega');
 for(const promo of [{},{cta:{}}]){
  const raw={...actual,mega:{...actual.mega,promo}},parsed=navigationLinkSchema.parse(raw);
  assert.deepEqual(parsed.mega.columns,actual.mega.columns);assert.equal(parsed.mega.promo,undefined);
 }
});
test('partial mega menus and promo content still require complete valid data',()=>{
 for(const mega of [{columns:[],promo:{heading:'Partial'}},{columns:[{heading:'Partial',links:[]}]},{columns:[],unknown:''}])
  assert.equal(navigationLinkSchema.safeParse({...link,mega}).success,false);
 assert.equal(navigationLinkSchema.safeParse({...link,presentation:'mega',submenuLabel:'Open',mega:{columns:[]}}).success,false);
 const actual=source.navigation.find(item=>item.presentation==='mega');
 assert.equal(navigationLinkSchema.safeParse({...actual,mega:{...actual.mega,promo:{heading:'Partial'}}}).success,false);
});
