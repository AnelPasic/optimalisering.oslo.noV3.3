import {sectionRecords} from './helpers/pages-cms-json.ts';
import {homepageBlockEditor} from './helpers/pages-cms-json.ts';
import {getHomepageBlock} from '../src/lib/home-builder.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import YAML from 'yaml';
import { pageSchema } from '../src/lib/content-schema.ts';
import { proofContentSchema, getPublishableCases } from '../src/lib/proof.ts';
import { cmsJsonSave, entryForFile, resolveField, assertPreservedContent } from './helpers/pages-cms-json.ts';
import {pageFilePaths} from './helpers/page-sources.ts';

const cms = YAML.parse(readFileSync('../.pages.yml', 'utf8'));
const records = [
  ...pageFilePaths().map(file => ({directory:'pages',file})),
  ...readdirSync('src/content/proof').filter(file=>file.endsWith('.json')).map(file=>({directory:'proof',file})),
].map(({directory,file})=>({
  path: `app/src/content/${directory}/${file}`, bytes: readFileSync(`src/content/${directory}/${file}`), directory,
}));
const hash = (bytes: Buffer | string) => createHash('sha256').update(bytes).digest('hex');

test('customer workflow maps each existing page to its dedicated file or correct service/editorial collection', () => {
  for (const name of ['home', 'priser', 'om', 'vurdering', 'kontakt', 'personvern', 'vilkar']) {
    assert.equal(entryForFile(cms, `app/src/content/pages/${name}.json`)?.type, 'file', name);
  }
  const services = cms.content.find((entry: any) => entry.name === 'serviceGroup').items.find((entry: any) => entry.name === 'services');
  const articles = cms.content.find((entry: any) => entry.name === 'insight').items.find((entry: any) => entry.name === 'insightArticles');
  assert.equal(services.type, 'collection');
  assert.equal(articles.type, 'collection');
  for (const file of pageFilePaths()) {
    const path = `app/src/content/pages/${file}`;
    const page = JSON.parse(readFileSync(`src/content/pages/${file}`, 'utf8'));
    const entry = entryForFile(cms, path);
    assert.ok(entry, path);
    assert.equal(cms.content.filter((candidate: any) => entryForFile({ ...cms, content: [candidate] }, path)).length, 1, 'No ambiguous page editor');
    if (entry.type === 'collection') {
      assert.equal(entry, page.kind === 'article' ? articles : services, path);
      assert.equal(entry.fields.find((field: any) => field.name === 'kind')?.default, page.kind, path);
    } else {
      assert.equal(entry.fields.find((field: any) => field.name === 'slug')?.readonly, true, path);
      assert.deepEqual(entry.operations, { create: false, rename: false, delete: false }, path);
    }
    assert.equal(entry.operations?.rename, false, path);
    assert.equal(entry.fields.some((field: any) => ['status', 'authority'].includes(field.name)), false, 'No page approval status editor');
  }
});

test('object repeaters start collapsed with meaningful summaries supported by Pages CMS', () => {
  let count = 0;
  function check(fields: any[]) {
    for (const definition of fields) {
      const field = resolveField(definition, cms.components);
      if (field.list && field.type === 'object' && field.list.max !== 1) {
        count++;
        assert.equal(field.list.collapsible?.collapsed, true, field.name);
        const summary = field.list.collapsible?.summary ?? '';
        assert.ok([...summary.matchAll(/\{(?:fields\.)?(\w+)\}/g)].some(([, key]) =>
          key === 'index' || field.fields?.some((item: any) => item.name === key)
        ), field.name + ': summary should use a field declared on the row');
      }
      if (field.fields) check(field.fields);
    }
  }
  function checkEntries(entries: any[]) {
    for (const entry of entries) entry.type === 'group' ? checkEntries(entry.items) : check(entry.fields);
  }
  checkEntries(cms.content);
  assert.ok(count > 0);
});

test('the multiple case reference retains a flat array without an outer list wrapper', () => {
  const proof=homepageBlockEditor(cms,'proof');
  const reference = proof.fields.find((field: any) => field.name === 'caseIds');
  assert.equal(reference.type, 'reference');
  assert.equal(reference.options.multiple, true);
  assert.equal(reference.list, undefined, 'multiple references already serialize as a flat array');
});

test('CMS-equivalent edit preserves every current JSON record semantically and untouched file hashes', () => {
  assert.equal(cms.settings.content.merge, true);
  for (const edited of records) {
    const original = JSON.parse(edited.bytes.toString()), form = structuredClone(original);
    if (edited.directory === 'pages') form.seo.description = 'H017B harmless memory-only edit';
    else form.source = 'H017B harmless memory-only edit';
    const entry = entryForFile(cms, edited.path);
    assert.ok(entry, edited.path);
    const after = JSON.parse(cmsJsonSave(original, form, entry, cms));
    const expected = structuredClone(form);
    assertPreservedContent(expected, after);
    const schema = edited.directory === 'pages' ? pageSchema : proofContentSchema;
    assertPreservedContent(schema.parse(expected),schema.parse(after),edited.path);
    for (const record of records.filter(record => record !== edited)) assert.equal(hash(readFileSync(record.path.slice(4))), hash(record.bytes), record.path);
  }
});

test('CMS rejects clearing mandatory text before it can create a broken content commit', () => {
  const seo = JSON.parse(records.find(record => record.path.endsWith('/seo.json'))!.bytes.toString());
  const ordinary = seo.sections.findIndex((section: any) => section._block === 'content' && section.items?.length);
  assert.notEqual(ordinary,-1);
  const requiredFields = [
    ['home', ['seo', 'title']], ['seo', ['hero', 'title']],
    ['seo', ['sections', ordinary, 'items', 0, 'title']], ['seo', ['faq', 0, 'question']],
  ] as const;
  for (const [name, path] of requiredFields) {
    const original = JSON.parse(records.find(record => record.path.endsWith('/' + name + '.json'))!.bytes.toString());
    const form = structuredClone(original);
    let object = form;
    for (const key of path.slice(0, -1)) object = object[key];
    object[path.at(-1)!] = '';
    assert.throws(() => cmsJsonSave(original, form, entryForFile(cms, `app/src/content/pages/${name}.json`), cms), /required/);
  }
});

test('initialized optional internal links accept blank input while rejecting an external route', () => {
  const original = JSON.parse(records.find(record => record.path.endsWith('/seo.json'))!.bytes.toString());
  const form = structuredClone(original);
  const item = sectionRecords(form).flatMap((section: any) => section.items ?? []).find((item: any) => item.href === undefined);
  assert.ok(item);
  item.href = ''; // Pages CMS initializeState supplies empty strings for missing scalars
  const entry = entryForFile(cms, 'app/src/content/pages/seo.json');
  const after = JSON.parse(cmsJsonSave(original, form, entry, cms));
  assertPreservedContent(original,after);
  assert.equal(pageSchema.safeParse(after).success,true);
  item.href = 'https://example.invalid/';
  assert.throws(() => cmsJsonSave(original, form, entry, cms), /pattern/);
});

test('raw preservation checks expose nonempty unmodeled repeater data loss', () => {
  const original = JSON.parse(readFileSync('src/content/global-elements/priser.json','utf8'));
  original.content.items[0].futureInternalMetadata = { token: 'must-survive' };
  const form = structuredClone(original);
  form.content.heading = 'H017B harmless memory-only edit';
  const after = JSON.parse(cmsJsonSave(original, form, entryForFile(cms, 'app/src/content/global-elements/priser.json'), cms));
  assert.throws(() => assertPreservedContent(form, after), /futureInternalMetadata.*nonempty content lost/);
});

test('merge preserves omitted metadata and independent case proof protections', () => {
  const record = records.find(record => record.path.endsWith('/home.json'))!;
  const original = JSON.parse(record.bytes.toString());
  original.unmodeled = { token: 'preserve', nested: [1, 2] };
  original.hero.unmodeled = { token: 'preserve nested object' };
  const form = structuredClone(original);
  for (const field of ['kind', 'unmodeled']) delete form[field];
  delete form.hero.unmodeled;
  form.hero.title = 'H017B harmless memory-only edit';
  const after = JSON.parse(cmsJsonSave(original, form, entryForFile(cms, record.path), cms));
  for (const field of ['slug', 'kind', 'unmodeled']) assert.deepEqual(after[field], original[field], field);
  assert.deepEqual(after.hero.unmodeled, original.hero.unmodeled);
  assert.equal(after.hero.title,form.hero.title);
  const proof = records.filter(record => record.directory === 'proof').map(record => JSON.parse(record.bytes.toString()));
  assert.deepEqual(getPublishableCases(getHomepageBlock(after,'proof').content, proof), getPublishableCases(getHomepageBlock(original,'proof').content, proof));
});

test('omitted unknown evidence values stay null and cannot make a case publishable', () => {
  const record = records.find(record => record.directory === 'proof')!;
  const original = JSON.parse(record.bytes.toString());
  const edited = structuredClone(original);
  delete edited.before; delete edited.after; delete edited.permissionEvidence;
  edited.publicationStatus = 'PUBLISHABLE'; edited.publicationApproved = true;
  edited.namingPermission = 'NAME_APPROVED'; edited.strategyReviewStatus = 'CONTENT_LOCKED';
  const parsed = proofContentSchema.parse(edited);
  assert.equal(parsed.before, null); assert.equal(parsed.after, null); assert.equal(parsed.permissionEvidence, null);
  assert.deepEqual(getPublishableCases({ publicationApproved: true, caseIds: [parsed.id] }, [parsed]), []);
});
