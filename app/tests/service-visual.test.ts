import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pageSchema } from '../src/lib/content-schema.ts';
import YAML from 'yaml';
import { entryForFile, resolveField } from './helpers/pages-cms-json.ts';

const fixture = JSON.parse(readFileSync('src/content/pages/konvertering.json', 'utf8'));

test('CMS service Hero accepts optional media and rejects external images, missing alt and invalid crops', () => {
  const valid = { kind: 'illustration', src: '/images/services/visibility.webp', alt: 'Relevant business discovered', positionX: 50, positionY: 50 };
  const withVisual = (visual: unknown) => ({ ...fixture, hero: { ...fixture.hero, visual } });
  const withImage = (image: unknown) => withVisual({ kind: 'image', image });

  assert.equal(pageSchema.safeParse(fixture).success, true);
  const none = { kind: 'none' };
  const image = { kind: 'image', image: valid };
  for (const visual of [none, image]) {
    const hero = pageSchema.parse(withVisual(visual)).hero;
    assert.ok(hero && 'visual' in hero);
    assert.deepEqual(hero.visual, visual);
  }
  for (const changes of [{ src: 'https://example.com/image.webp' }, { src: '/images/home/hero-customer.webp' }, { src: '/images/services/../home/a.webp' }, { alt: '' }, { positionX: -1 }, { positionY: 101 }, { kind: 'dashboard' }]) {
    assert.equal(pageSchema.safeParse(withImage({ ...valid, ...changes })).success, false, JSON.stringify(changes));
  }
});

test('CMS exposes service media under Hero, SEO controls and readonly company disclosure', () => {
  const cms = YAML.parse(readFileSync('../.pages.yml', 'utf8'));
  const fields = entryForFile(cms, 'app/src/content/pages/konvertering.json').fields;
  assert.deepEqual(fields.find((field: any) => field.name === 'seo').fields.map((field: any) => field.name), ['title', 'description', 'noindex']);

  const hero = resolveField(fields.find((field: any) => field.name === 'hero'), cms.components);
  const visual = resolveField(hero.fields.find((field: any) => field.name === 'visual'), cms.components);
  assert.equal(visual.blockKey, 'kind');
  assert.deepEqual(visual.blocks.map((field: any) => field.name), ['none', 'video', 'youtube', 'image']);
  const image = visual.blocks.find((field: any) => field.name === 'image').fields.find((field: any) => field.name === 'image');
  assert.deepEqual(image.fields.map((field: any) => field.name), ['kind', 'src', 'alt', 'positionX', 'positionY']);
  assert.equal(image.fields.find((field: any) => field.name === 'alt').required, true);
  assert.equal(image.fields.find((field: any) => field.name === 'src').options.media, 'serviceHeroImages');
  assert.equal(cms.media.find((item: any) => item.name === 'serviceHeroImages').input, 'app/public/images/services');

  const footer = entryForFile(cms, 'app/src/content/site-chrome/footer.json');
  const disclosure = footer.fields.find((field: any) => field.name === 'providerText');
  assert.equal(disclosure.readonly, true);
  assert.equal(disclosure.required, true);
});
