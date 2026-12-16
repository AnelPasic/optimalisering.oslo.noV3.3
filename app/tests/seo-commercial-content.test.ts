import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import YAML from 'yaml';
import {pageSchema} from '../src/lib/content-schema.ts';
import {cmsJsonSave,entryForFile,assertPreservedContent} from './helpers/pages-cms-json.ts';

test('SEO page covers consultant, services and Oslo without additional competing slugs',()=>{
 const page=JSON.parse(readFileSync('src/content/pages/seo.json','utf8'));
 const header=JSON.parse(readFileSync('src/content/site-chrome/header.json','utf8'));
 assert.equal(page.slug,'seo');
 assert.equal(page.kind,'service');


 assert.equal(pageSchema.safeParse(page).success,true);
 assert.ok(page.seo.title.trim()&&page.hero.title.trim());
 const visible=pageSchema.parse(page).sections;
 assert.equal(new Set(visible.map(s=>s.id)).size,visible.length);
 // Links can be native link rows, safe Markdown links or canonical PageList references.
 const links=new Set<string>();
 const collect=(value:unknown)=>{
  if(typeof value==='string'){for(const match of value.matchAll(/\]\((\/[^)]+)\)/g))links.add(match[1]);return;}
  if(Array.isArray(value)){value.forEach(collect);return;}
  if(value&&typeof value==='object'){
   const row=value as Record<string,unknown>;
   if(typeof row.href==='string')links.add(row.href);
   if(typeof row.slug==='string'&&row.slug.startsWith('innsikt/'))links.add('/'+row.slug+'/');
   Object.values(row).forEach(collect);
  }
 };
 collect(page.sections);collect(page.faq);
 for(const url of ['/lokal-seo/','/innsikt/google-bedriftsprofil/','/priser/'])assert.ok(links.has(url),url);
 const menu=header.navigation.find((l:{href:string})=>l.href==='/synlighet/');
 const childLinks=menu.presentation==='mega'
  ? menu.mega?.columns.flatMap((column:{links:Array<{href:string}>})=>column.links)??[]
  : menu.children??[];
 assert.ok(childLinks.some((c:{href:string})=>c.href==='/seo/'));
});

test('SEO service copy is editable in native Pages CMS without modifying commercial globals',()=>{
 const page=JSON.parse(readFileSync('src/content/pages/seo.json','utf8'));
 const cms=YAML.parse(readFileSync('../.pages.yml','utf8'));
 const entry=entryForFile(cms,'app/src/content/pages/seo.json');
 assert.equal(entry?.type,'collection');
 const edited=structuredClone(page);
 edited.sections.find((s:any)=>s._block==='content'&&Array.isArray(s.body)).body.push('Kun syntetisk SEO CMS-fixture.');
 const serialized=JSON.parse(cmsJsonSave(page,edited,entry,cms));
 assertPreservedContent(edited,serialized);
 assertPreservedContent(pageSchema.parse(edited),pageSchema.parse(serialized));
});
