import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import YAML from 'yaml';
import {cmsJsonSave,entryForFile,resolveField,assertPreservedContent} from './helpers/pages-cms-json.ts';
import {pageSchema} from '../src/lib/content-schema.ts';
import {resolvePageHero,resolveHeroView} from '../src/lib/page-hero.ts';
import {homeSectionDataSchema} from '../src/lib/home-section-data.ts';
import {siteChrome} from '../src/lib/site-chrome-data.ts';
const read=(path:string)=>readFileSync(new URL(path,import.meta.url),'utf8');
const cms=YAML.parse(read('../../.pages.yml'));
test('CMS saves and clears Hero defaults independently of site theme and page content',()=>{
 const appearance=JSON.parse(read('../src/content/site-chrome/appearance.json'));
 const entry=entryForFile(cms,'app/src/content/site-chrome/appearance.json');
 const heroDefaults={layout:'split-left',surface:'secondary',primaryCta:{buttonStyle:'btn-accent',buttonRadius:'rounded-full',iconName:'chart-bar'},secondaryCta:{buttonStyle:'btn-outline',buttonRadius:'theme',iconName:'map-pin'}};
 const saved=JSON.parse(cmsJsonSave(appearance,{...appearance,heroDefaults},entry,cms));
 assertPreservedContent({...appearance,heroDefaults},saved);
 const chrome=homeSectionDataSchema.shape.chrome.parse({...siteChrome,heroDefaults:saved.heroDefaults});
 assert.deepEqual(chrome.heroDefaults,heroDefaults);
 const cleared=JSON.parse(cmsJsonSave(saved,{...appearance,heroDefaults:{layout:'',surface:'',primaryCta:{buttonStyle:'',buttonRadius:'',iconName:''},secondaryCta:{buttonStyle:'',buttonRadius:'',iconName:''}}},entry,cms));
 assert.equal(cleared.heroDefaults,undefined);
 const otherSettings={...appearance};delete otherSettings.heroDefaults;
 assertPreservedContent(otherSettings,cleared);
});
test('all page and special Hero editors save Phosphor names and button choices without losing media or copy',()=>{
 for(const path of ['app/src/content/pages/home.json','app/src/content/pages/chatgpt-ads.json','app/src/content/presentation/hero-layouts.json','app/src/content/terminology/glossary.json']){
  const source=JSON.parse(read('../'+path.slice('app/'.length))),entry=entryForFile(cms,path);
  const edited=structuredClone(source);
  edited.hero.layout='default';
  edited.hero.primaryCta={...edited.hero.primaryCta,buttonStyle:'btn-secondary',buttonRadius:'theme',iconName:'chart-bar'};
  edited.hero.secondaryCta={label:'Test',href:'/kontakt/',buttonStyle:'link',iconName:'arrow-right'};
  const saved=JSON.parse(cmsJsonSave(source,edited,entry,cms));
  assertPreservedContent(edited,saved);
  const heroField=resolveField(entry.fields.find((field:any)=>field.name==='hero'),cms.components);
  assert.equal(resolveField(heroField.fields.find((field:any)=>field.name==='primaryCta'),cms.components).fields.find((field:any)=>field.name==='iconName').component,'cardIconName');
  if(source.kind){
   assert.ok(pageSchema.safeParse(saved).success);
   const view=resolvePageHero(saved);
   const resolved=resolveHeroView({...view,layout:'default',surface:'default'},{layout:'centered-none',surface:'neutral',primaryCta:{iconName:'map-pin',buttonStyle:'btn-accent'}});
   assert.equal(resolved.layout,'centered');assert.equal(resolved.visual.kind,'none');
   assert.equal(resolved.primaryCta?.buttonRadius,'theme');
   assert.equal(resolved.primaryCta?.iconName,'chart-bar');assert.equal(resolved.primaryCta?.buttonStyle,'btn-secondary');
  }
 }
});
