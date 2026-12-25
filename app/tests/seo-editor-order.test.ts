import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pageSchema } from '../src/lib/content-schema.ts';
import { glossarySchema } from '../src/lib/terminology.ts';
import YAML from 'yaml';
import {pageFilePaths} from './helpers/page-sources.ts';
import { entryForFile, cmsJsonSave, assertPreservedContent } from './helpers/pages-cms-json.ts';

const config = YAML.parse(readFileSync('../.pages.yml', 'utf8'));
type Field = { name?: string; label?: string; type?: string; required?: boolean; readonly?: boolean; default?: boolean; fields?: Field[] };
type Entry = { name: string; label: string; type?: string; path?: string; fields?: Field[]; items?: Entry[] };

function sitePageEditors(entries: Entry[]): Entry[] {
  return entries.flatMap(entry => [
    ...(entry.path?.startsWith('app/src/content/pages') && ['file', 'collection'].includes(entry.type ?? '') ? [entry] : []),
    ...sitePageEditors(entry.items ?? []),
  ]);
}

test('URL-slug, SEO and Hero precede content, then listing settings precede advanced options', () => {
  const editors = sitePageEditors(config.content);
  assert.equal(editors.length, 10, 'Two unified collections and eight other fixed page editors');
  const services=editors.find(editor=>editor.name==='services');
  assert.ok(services);
  assert.deepEqual(services.fields?.slice(0,6).map(field=>field.name),['slug','seo','hero','sections','faq','listing']);
  const glossary = config.content.find((entry: Entry) => entry.name === 'terminology');
  assert.deepEqual(glossary?.fields?.[0]?.name, 'hero');
  assert.equal(services.fields?.[0]?.readonly,undefined,'Create needs editable URL slug');
  assert.equal(services.fields?.[0]?.required,true);
  const articles=editors.find(editor=>editor.name==='insightArticles');
  assert.ok(articles);
  const articleFields=['slug','seo','hero','articleSummary','sections','faq','listing','article','kind','advanced'];
  assert.deepEqual(articles.fields?.map(field=>field.name).filter(name=>articleFields.includes(name??'')),articleFields);
  assert.equal(articles.fields?.[0]?.readonly,undefined);
  assert.equal(articles.fields?.[0]?.required,true);
  const originalEditors=editors.filter(editor=>!['services','insightArticles'].includes(editor.name));
  assert.equal(originalEditors.length,8);
  for (const editor of originalEditors) {
    assert.equal(editor.fields?.[0]?.name, 'slug', `${editor.label}: URL-slug must appear first`);
    const seo = editor.fields?.[1];
    assert.equal(seo?.type, 'object', editor.label);
    assert.equal(seo?.required, true, editor.label);
    assert.deepEqual(seo.fields?.map(field => field.name), ['title', 'description', 'noindex'], editor.label);
    assert.deepEqual(seo.fields?.slice(0, 2).map(field => field.label), ['Sidetittel', 'Metabeskrivelse'], editor.label);
    assert.ok(seo.fields?.slice(0, 2).every(field => field.required === true), editor.label);
    assert.equal(editor.fields?.filter(field => field.name === 'seo').length, 1, editor.label);
    // URL-slug remains the unchanged top-level JSON field: this is only a visual reorder.
    const standardFields=['slug','seo','hero','sections','faq','listing','advanced'];
    assert.deepEqual(editor.fields?.map(field=>field.name).filter(name=>standardFields.includes(name??'')),standardFields,editor.label);
    const slug = editor.fields?.[0];
    assert.equal(slug?.label, 'URL-slug', editor.label);
    assert.equal(slug?.type, 'string', editor.label);
    assert.equal(slug?.readonly, true, editor.label);
    assert.equal(slug?.required, true, editor.label);
    assert.equal(editor.fields?.filter(field => field.name === 'slug').length, 1, editor.label);
  }
});

test('The existing shared layout always emits canonical, SEO metadata and basic Organization JSON-LD', () => {
  const pageLayout = readFileSync('src/layouts/SiteLayout.astro', 'utf8');
  const routes = readFileSync('src/pages/[...slug].astro', 'utf8');
  const glossary = readFileSync('src/pages/begreper.astro', 'utf8');
  const notFound = readFileSync('src/pages/404.astro', 'utf8');
  assert.match(pageLayout, /<title>\{title\}<\/title>/);
  assert.match(pageLayout, /meta name="description" content=\{description\}/);
  assert.match(pageLayout, /link rel="canonical" href=\{canonical\}/);
  assert.match(pageLayout, /'@context': 'https:\/\/schema\.org'/);
  assert.match(pageLayout, /'@type': 'Organization'/);
  assert.match(pageLayout, /script type="application\/ld\+json"/);
  assert.match(pageLayout, /\{noindex && <meta name="robots" content="noindex, nofollow" \/>\}/);
  for (const page of [routes, glossary, notFound]) assert.match(page, /<SiteLayout\b/);
});

test('CMS round-trips the canonical slug with the existing content filename', () => {
  const files = pageFilePaths();
  assert.ok(files.length > 0);
  for (const file of files) {
    const path = `app/src/content/pages/${file}`;
    const entry = entryForFile(config, path);
    assert.ok(entry, file);
    const original = JSON.parse(readFileSync(`src/content/pages/${file}`, 'utf8'));
    assert.equal(typeof original.slug, 'string', file);
    const expectedFile = original.kind === 'article' ? 'managed-articles/' + original.slug.replace('/', '-') : original.slug;
    if (file === 'konvertering.json') {
      assert.equal(original.slug, 'konverteringsoptimalisering', file);
    } else {
      assert.equal(file.replace(/\.json$/, ''), expectedFile, file);
    }
    const saved = JSON.parse(cmsJsonSave(original, original, entry, config));
    assert.equal(saved.slug, original.slug, file);
    assert.deepEqual(saved.seo, original.seo, file);
    assertPreservedContent(original.hero, saved.hero, file+' Hero');
  }
  // Home uses / in the router; its internal source id is "home".
  const home = JSON.parse(readFileSync('src/content/pages/home.json', 'utf8'));
  assert.equal(home.slug, 'home');
  const routes = readFileSync('src/pages/[...slug].astro','utf8');
  assert.match(routes, /route\.family === 'home' \? undefined : data\.slug/);
});

test('Each public page editor exposes the same optional SEO noindex switch', () => {
  const glossary = config.content.find((entry: Entry) => entry.name === 'terminology');
  assert.ok(glossary);
  for (const editor of [...sitePageEditors(config.content), glossary]) {
    const seo = editor.fields?.find((field: Field) => field.name === 'seo');
    const toggle = seo?.fields?.find((field: Field) => field.name === 'noindex');
    assert.equal(toggle?.label, 'Skjul fra søkemotorer (noindex)', editor.name);
    assert.equal(toggle?.type, 'boolean', editor.name);
    assert.equal(toggle?.default, false, editor.name);
    assert.notEqual(toggle?.required, true, editor.name);
  }
});

test('SEO noindex survives simulated CMS saves from off to on to off', () => {
  const fixtures = [
    'pages/home.json', 'pages/priser.json', 'pages/seo.json',
    'pages/managed-articles/innsikt-google-bedriftsprofil.json', 'terminology/glossary.json',
  ];
  for (const file of fixtures) {
    const schema = file.startsWith('pages/') ? pageSchema : glossarySchema;
    const entry = entryForFile(config, 'app/src/content/' + file);
    assert.ok(entry, file);
    let data = JSON.parse(readFileSync('src/content/' + file, 'utf8'));
    if (data.seo) delete data.seo.noindex;
    assert.equal(schema.parse(data).seo?.noindex, undefined, file);
    const originalListing = data.listing?.visible;
    for (const noindex of [true, false]) {
      const form = { ...data, seo: { ...data.seo, noindex } };
      data = JSON.parse(cmsJsonSave(data, form, entry, config));
      assert.equal(schema.parse(data).seo?.noindex, noindex, file);
      assert.equal(data.listing?.visible, originalListing, file);
    }
    assert.equal(schema.safeParse({ ...data, seo: { ...data.seo, noindex: 'true' } }).success, false, file);
  }
  const testside = JSON.parse(readFileSync('src/content/pages/testside.json', 'utf8'));
  assert.equal(pageSchema.parse(testside).seo.noindex, true);
});
