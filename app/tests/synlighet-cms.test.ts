import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import YAML from 'yaml';
import { pageSchema } from '../src/lib/content-schema.ts';
import { visibleServiceSections } from '../src/lib/service-sections.ts';
import { assertPreservedContent, cmsJsonSave, entryForFile, resolveField } from './helpers/pages-cms-json.ts';

const source = JSON.parse(readFileSync('src/content/pages/synlighet.json', 'utf8'));
const cms = YAML.parse(readFileSync('../.pages.yml', 'utf8'));
const local = () => ({ _block: 'content', id: 'cms-pilot-test', heading: 'CMS-pilot', body: ['Kun test.'] });

test('Synlighet defaults retain every section and ordinary visibility preserves identity, text and ordering', () => {
  const page = structuredClone(source);
  page.sections.splice(1, 0, { ...local(), visibility: 'hidden' });
  const parsed = pageSchema.parse(page);
  assert.deepEqual(visibleServiceSections(parsed).map(s => s.id), pageSchema.parse(source).sections.map(s => s.id));
  assert.deepEqual(parsed.sections[1].body, ['Kun test.']);
  delete page.sections[1].visibility;
  page.sections.push(page.sections.splice(1, 1)[0]);
  assert.equal(visibleServiceSections(pageSchema.parse(page)).at(-1)?.id, 'cms-pilot-test');
  assert.deepEqual(visibleServiceSections(pageSchema.parse(source)), pageSchema.parse(source).sections);
  const other = { slug: 'konvertering', sections: [{ id: 'unchanged', visibility: 'hidden' as const }] };
  assert.deepEqual(visibleServiceSections(other), [], 'visibility also applies on other services');
});

test('one visible sjekk can be a global or protected local row; hiding/removing/duplicating is rejected', () => {
  const selected = source.sections.find((s: any) => s._block === 'global' && s.element === 'sjekk');
  assert.deepEqual(selected, { _block: 'global', element: 'sjekk' });
  for (const operation of ['hide', 'remove', 'duplicate']) {
    const page = structuredClone(source), index = page.sections.findIndex((s: any) => s.element === 'sjekk');
    if (operation === 'hide') page.sections[index].visibility = 'hidden';
    if (operation === 'remove') page.sections.splice(index, 1);
    if (operation === 'duplicate') page.sections.push(structuredClone(page.sections[index]));
    assert.equal(pageSchema.safeParse(page).success, false, operation);
  }
  const local=structuredClone(source);
  local.sections=local.sections.map((s:any)=>s.element==='sjekk'?{_block:'protected',id:'sjekk',heading:'Gratis sjekk lokalt',body:[]}:s);
  assert.equal(pageSchema.safeParse(local).success,true,'legacy protected local remains valid when global is removed');
  local.sections.push({_block:'global',element:'sjekk'});
  assert.equal(pageSchema.safeParse(local).success,false,'local and global cannot coexist');
});

test('ordinary hide/remove is safe while duplicate, reserved and invalid anchors and visibility are rejected', () => {
  const page = structuredClone(source);
  const ordinary: ReturnType<typeof local> & { visibility?: 'hidden' } = { ...local(), visibility: 'hidden' };
  page.sections.push(ordinary);
  assert.ok(!visibleServiceSections(pageSchema.parse(page)).some(s => s.id === ordinary.id));
  delete ordinary.visibility;
  assert.ok(visibleServiceSections(pageSchema.parse(page)).some(s => s.id === ordinary.id));
  assert.equal(pageSchema.safeParse({ ...page, sections: page.sections.slice(0, -1) }).success, true);
  for (const id of [ordinary.id, 'kanaler', 'hero', 'service-hero', 'resultater', 'service-priser', 'sporsmal', '', 'a b', 'x" onload="x']) {
    const invalid = structuredClone(page); invalid.sections.push({ ...local(), id });
    assert.equal(pageSchema.safeParse(invalid).success, false, id);
  }
  const invalid = structuredClone(source); invalid.sections.push({ ...local(), visibility: 'raw-css' });
  assert.equal(pageSchema.safeParse(invalid).success, false);
});

test('unified service editor retains visibility, proof and validated local anchors', () => {
  const entry = entryForFile(cms, 'app/src/content/pages/synlighet.json');
  const group = cms.content.find((e: any) => e.name === 'serviceGroup');
  assert.equal(group?.type, 'group');
  const services = group.items.find((e: any) => e.name === 'services');
  assert.equal(services?.label, 'Alle tjenester');
  assert.equal(group.items.length, 1, 'One collection, not duplicate editors');
  assert.equal(entry.type, 'collection');
  assert.equal(entry.name,'services');
  assert.ok(!services.exclude.includes('synlighet.json'));
  for (const name of ['sections','faq','hero','seo','kind'])assert.ok(services.fields.some((f:any)=>f.name===name),name);
  const sections = entry.fields.find((f: any) => f.name === 'sections');
  assert.ok(sections.blocks.some((b: any) => b.name === 'proofList'));
  assert.ok(!services.fields.some((f: any) => f.name === 'proof'));
  const content = resolveField(sections.blocks.find((b: any) => b.name === 'content'), cms.components);
  assert.equal(content.fields.find((f: any) => f.name === 'id').readonly, undefined);
  assert.ok(content.fields.find((f: any) => f.name === 'id').pattern);
  assert.ok(content.fields.find((f: any) => f.name === 'visibility'));
  assert.ok(!cms.components.sectionContent.fields.some((f: any) => f.name === 'visibility'));
  assert.ok(!cms.components.sectionProtected.fields.some((f: any) => f.name === 'visibility'));
  const form = structuredClone(source); form.sections.push({ ...local(), visibility: 'hidden' });
  const saved = JSON.parse(cmsJsonSave(source, form, entry, cms));
  assertPreservedContent(form, saved);
  assert.ok(pageSchema.safeParse(saved).success);
});

test('page-owned links cannot become orphaned by hiding or removing a local target', () => {
  const page = structuredClone(source);
  page.sections.push(local());
  page.hero.primaryCta.href = '/synlighet/#cms-pilot-test';
  assert.ok(pageSchema.safeParse(page).success);
  page.sections.at(-1).visibility = 'hidden';
  assert.equal(pageSchema.safeParse(page).success, false);
  page.sections.pop();
  assert.equal(pageSchema.safeParse(page).success, false);
});
