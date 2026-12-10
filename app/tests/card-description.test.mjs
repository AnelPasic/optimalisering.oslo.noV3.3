import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import YAML from 'yaml';
import {cardDescriptionDisplaySchema} from '../src/lib/card-description.ts';
import {contentItemSchema,sharedContentSchema} from '../src/lib/shared-content.ts';
import {homepageBlockSchema} from '../src/lib/home-builder.ts';
import {cmsJsonSave} from './helpers/pages-cms-json.ts';
const cms=YAML.parse(readFileSync('../.pages.yml','utf8'));
const sample={_block:'content',uid:'123e4567-e89b-42d3-a456-426614174000',id:'qa-description',name:'Fiktiv seksjon',heading:'Fiktiv overskrift',body:[],items:[{title:'Fiktivt kort',text:'**Fiktiv** beskrivelse'}]};

test('card description display is bounded and empty/legacy choices keep normal rendering',()=>{
 for(const value of [undefined,null,'','  '])assert.equal(cardDescriptionDisplaySchema.parse(value),undefined);
 for(const value of ['default','plus','arrow','hover'])assert.equal(cardDescriptionDisplaySchema.parse(value),value);
 for(const value of ['open','collapse-plus','plus hidden',false])assert.equal(cardDescriptionDisplaySchema.safeParse(value).success,false);
});

test('all four display choices survive local/global schemas and native CMS JSON saving',()=>{
 const fields=cms.components.globalMarkdownItems.fields,definition=fields.find(f=>f.name==='descriptionDisplay');
 assert.equal(definition.component,'cardDescriptionDisplay');
 assert.deepEqual(cms.components.cardDescriptionDisplay.options.values.map(x=>x.label),['Default','Collapsed +','Collapsed Arrow','Collapsed hover']);
 const entry={fields:[{name:'items',component:'globalMarkdownItems'}]};
 for(const descriptionDisplay of ['default','plus','arrow','hover']){
  const item={...sample.items[0],descriptionDisplay};
  assert.equal(contentItemSchema.parse(item).descriptionDisplay,descriptionDisplay);
  const raw={...sample,items:[item]},shared=sharedContentSchema.parse(raw),local=homepageBlockSchema.parse(raw);
  assert.equal(shared.items[0].descriptionDisplay,descriptionDisplay);assert.equal(local.items[0].descriptionDisplay,descriptionDisplay);
  const saved=JSON.parse(cmsJsonSave({items:sample.items},{items:[item]},entry,cms));
  assert.equal(saved.items[0].descriptionDisplay,descriptionDisplay);assert.equal(saved.items[0].text,item.text);
 }
});
﻿
test('CMS can clear a card description while preserving the title, icon and link', () => {
 const card={title:'Fiktivt kort',iconName:'target',href:'/seo/',label:'Les mer',descriptionDisplay:'arrow'};
 const entry={fields:[{name:'items',component:'globalMarkdownItems'}]};
 const original={items:[{...card,text:'Eksisterende tekst'}]};
 const saved=JSON.parse(cmsJsonSave(original,{items:[{...card,text:''}]},entry,cms));
 assert.deepEqual(saved.items,[card]);
 const raw={...sample,...saved};
 for(const schema of [sharedContentSchema,homepageBlockSchema]){
  const [item]=schema.parse(raw).items;
  assert.equal(item.text,'');
  assert.equal(item.iconName,card.iconName);
  assert.equal(item.href,card.href);
 }
});
