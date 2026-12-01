import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import YAML from 'yaml';
import {cardDecorationSchema,cardDecoration,badgePresentation} from '../src/lib/card-decoration.ts';
import {contentItemSchema,sharedContentSchema} from '../src/lib/shared-content.ts';
import {homepageBlockSchema} from '../src/lib/home-builder.ts';
import {cmsJsonSave} from './helpers/pages-cms-json.ts';
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
test('local and global cards keep badge choices through schema and CMS saving',()=>{
 const cms=YAML.parse(read('../../.pages.yml'));
 const item={title:'Example',text:'Card text',badge:'Example',badgeClass:'badge-primary',badgeStyle:'badge-soft',badgeSize:'badge-xl'};
 const section={_block:'content',uid:'123e4567-e89b-42d3-a456-426614174000',id:'qa-badge',name:'Example',heading:'Example',items:[item]};
 for(const parsed of [contentItemSchema.parse(item),sharedContentSchema.parse(section).items[0],homepageBlockSchema.parse(section).items[0]]){
  assert.equal(parsed.badgeStyle,item.badgeStyle);assert.equal(parsed.badgeSize,item.badgeSize);
 }
 const saved=JSON.parse(cmsJsonSave({items:[]},{items:[item]},{fields:[{name:'items',component:'globalMarkdownItems'}]},cms));
 assert.deepEqual(saved.items,[item]);
});
test('badge color, style and size combine independently and survive projection',()=>{
 for(const badgeStyle of ['badge-outline','badge-soft','badge-dash','badge-ghost'])for(const badgeSize of ['badge-xs','badge-sm','badge-md','badge-lg','badge-xl']){
  const source={badge:'Example',badgeClass:'badge-primary',badgeStyle,badgeSize},parsed=cardDecorationSchema.parse(source);
  assert.deepEqual(cardDecoration(parsed),source);
  assert.deepEqual(badgePresentation(parsed),{color:'badge-primary',style:badgeStyle,size:badgeSize});
 }
});
test('legacy badge classes retain their appearance; explicit style can replace or clear it',()=>{
 assert.deepEqual(badgePresentation({badgeClass:'badge-outline'}),{color:undefined,style:'badge-outline',size:undefined});
 assert.deepEqual(badgePresentation({badgeClass:'badge-outline',badgeStyle:'badge-soft',badgeSize:'badge-xl'}),{color:undefined,style:'badge-soft',size:'badge-xl'});
 assert.equal(badgePresentation({badgeClass:'badge-outline',badgeStyle:'default'}).style,undefined);
 for(const value of [undefined,null,'',' ']){
  const parsed=cardDecorationSchema.parse({badgeStyle:value,badgeSize:value});
  assert.equal(parsed.badgeStyle,undefined);assert.equal(parsed.badgeSize,undefined);
 }
 for(const source of [{badgeStyle:'badge-primary'},{badgeSize:'badge-xxl'},{badgeStyle:'badge-soft hidden'},{badgeSize:'badge-xl arbitrary'}])assert.equal(cardDecorationSchema.safeParse(source).success,false);
});
test('all CMS badge editors expose separate style and size fields',()=>{
 const cms=YAML.parse(read("../../.pages.yml"));
 let count=0;
 function visit(value){
  if(!value||typeof value!=='object')return;
  if(Array.isArray(value.fields)){
   const fields=value.fields;
   if(fields.some(field=>field.name==='badgeClass')){
    for(const name of ['badgeStyle','badgeSize'])assert.ok(fields.some(field=>field.name===name),'missing '+name);
    count++;
   }
  }
  for(const child of Object.values(value))if(Array.isArray(child))child.forEach(visit);else if(child&&typeof child==='object')visit(child);
 }
 visit(cms);
 assert.ok(count>0);
 assert.deepEqual(cms.components.cardBadgeSize.options.values.map(value=>value.name),['default','badge-xs','badge-sm','badge-md','badge-lg','badge-xl']);
 assert.ok(cms.components.cardBadgeStyle.options.values.some(value=>value.name==='badge-outline'));
 assert.ok(cms.components.cardBadgeStyle.options.values.some(value=>value.name==='badge-soft'));
});
