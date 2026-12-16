import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import YAML from 'yaml';
import { pageSchema } from '../src/lib/content-schema.ts';
import { getGlobalElement, getHomepageBlocks, isHomepageSectionVisible } from '../src/lib/home-builder.ts';
import { seoCalculatorContentSchema } from '../src/lib/seo-keyword-calculator-content.ts';
import { sharedContentSchema } from '../src/lib/shared-content.ts';
import { cmsJsonSave, entryForFile } from './helpers/pages-cms-json.ts';

const cms = YAML.parse(readFileSync('../.pages.yml', 'utf8'));
const element = 'seo-kalkulator';
const file = `app/src/content/global-elements/${element}.json`;
const placement = { _block: 'global', element };
const readJson = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

test('SEO calculator master can save and reopen copy and defaults with its identity protected', () => {
  const entry = entryForFile(cms, file);
  assert.deepEqual(entry.operations, { create: false, rename: false, delete: false });
  for (const name of ['id', 'uid', '_block']) {
    assert.equal(entry.fields.find((field: { name: string }) => field.name === name).readonly, true);
  }
  const master = readJson(file.slice(4));
  const edited = structuredClone(master);
  edited.content.labels.searches = 'Månedlig søkevolum';
  edited.content.defaults.searches = 650;
  edited.content.defaults.cost = 0;
  const saved = JSON.parse(cmsJsonSave(master, edited, entry, cms));
  assert.deepEqual(saved, edited);
  assert.deepEqual(JSON.parse(cmsJsonSave(saved, master, entry, cms)), master);
  assert.deepEqual(getGlobalElement(element).content, master.content);
});

test('home, service, pricing, index and ordinary pages store only a reference and its local placement', () => {
  for (const slug of ['home', 'seo', 'priser', 'innsikt', 'om']) {
    const path = `app/src/content/pages/${slug}.json`;
    const original = readJson(path.slice(4));
    const entry = entryForFile(cms, path);
    for (const visibility of [undefined, 'hidden']) {
      for (const first of [true, false]) {
        const row = visibility ? { ...placement, visibility } : placement;
        const sections = first ? [row, ...original.sections] : [...original.sections, row];
        const saved = JSON.parse(cmsJsonSave(original, { ...original, sections }, entry, cms));
        assert.deepEqual(saved.sections[first ? 0 : saved.sections.length - 1], row, slug);
        const parsed = pageSchema.parse(saved);
        const rendered = (slug === 'home' ? getHomepageBlocks(parsed) : parsed.sections).filter(isHomepageSectionVisible);
        if (visibility) {
          assert.ok(rendered.every(section => section.id !== element), slug);
        } else {
          const section = rendered[first ? 0 : rendered.length - 1];
          assert.equal(section._block, 'seoCalculator', slug);
          assert.deepEqual(section.content, getGlobalElement(element).content, slug);
        }
      }
    }
    assert.equal(pageSchema.safeParse({ ...original, sections: [...original.sections, placement, placement] }).success, false, slug);
  }
});

test('local and reusable content cannot claim calculator element or control anchors', () => {
  const page = readJson('src/content/pages/om.json');
  const shared = readJson('src/content/global-content/kanaler.json');
  for (const id of [element, 'calc-seo-kalkulator-searches']) {
    const row = { _block: 'content', id, heading: 'Ankerprøve', body: [] };
    assert.equal(pageSchema.safeParse({ ...page, sections: [row, ...page.sections] }).success, false);
    assert.equal(sharedContentSchema.safeParse({ ...shared, id }).success, false);
  }
});

test('SEO cost switch is on for older masters and persists when switched off in CMS', () => {
  const entry = entryForFile(cms, file);
  const master = readJson(file.slice(4));
  const oldContent = { ...master.content };
  delete oldContent.showSeoCost;
  assert.equal(seoCalculatorContentSchema.parse(oldContent).showSeoCost, true);

  let saved = master;
  for (const showSeoCost of [true, false]) {
    const edited = { ...saved, content: { ...saved.content, showSeoCost } };
    saved = JSON.parse(cmsJsonSave(saved, edited, entry, cms));
    assert.equal(seoCalculatorContentSchema.parse(saved.content).showSeoCost, showSeoCost);
    assert.equal(saved.content.defaults.cost, master.content.defaults.cost);
  }
});
