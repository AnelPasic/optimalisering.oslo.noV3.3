import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path: string) => readFileSync('src/styles/' + path, 'utf8');

test('h3 type scale has one shared owner, not one declaration per card', () => {
  const shared = read('shared.css');
  const home = read('compositions/home.css');
  const packages = read('compositions/package.css');
  const assessment = read('compositions/assessment.css');
  const sections = read('compositions/sections.css');
  const pricing = read('compositions/pricing.css');
  const service = read('compositions/service.css');
  const terminology = read('terminology.css');

  assert.match(shared, /h3\s*\{\s*font-size:\s*var\(--type-h3\);\s*line-height:\s*var\(--leading-h3\);\s*letter-spacing:\s*-.035em;\s*\}/);
  assert.doesNotMatch(home, /need-card/);
  const card = readFileSync('src/components/ContentCard.astro','utf8');
  const title = readFileSync('src/components/CardContent.astro','utf8');
  assert.match(card, /<CardContent\b/);
  assert.match(title, /<h3[^>]*class:list=\{\['card-title'/);
  for (const component of [card, title]) {
    assert.doesNotMatch(component, /font-size:|--type-h3|--leading-h3/);
  }
  assert.doesNotMatch(packages, /\.site-shell \.package-card h3\s*\{/);
  assert.doesNotMatch(assessment, /\.site-shell \.form-heading h3\s*\{/);
  assert.match(shared, /\.form-heading h3\s*\{\s*margin-bottom:\s*27px;\s*\}/);
  assert.doesNotMatch(shared, /\.assessment-copy h2\s*\{/);
  assert.doesNotMatch(sections, /\.site-shell h2\s*\{/);
  assert.doesNotMatch(pricing, /\[data-page-family="pricing"\] \.package-card h2\s*\{/);
  assert.doesNotMatch(service, /\[data-page-family="service"\] \.service-package h3\s*\{/);
  assert.match(terminology, /\.glossary-group h2\s*\{\s*max-width:\s*320px;\s*\}/);
});

test('intentional smaller heading variants remain untouched', () => {
  const shared = read('shared.css');
  const packages = read('compositions/package.css');

  assert.match(shared, /\.process-items h3\s*\{\s*font-size:\s*var\(--type-h4\);\s*line-height:\s*var\(--leading-h4\);\s*\}/);
  assert.match(packages, /\.package-offer \.package-heading h2, \.site-shell \.package-offer \.package-heading h3\s*\{\s*font-size:\s*var\(--type-h4\);\s*line-height:\s*var\(--leading-h4\);\s*\}/);
  assert.match(shared, /\.info-item h3\s*\{\s*margin-bottom:\s*16px;\s*\}/);
  assert.match(read('compositions/sections.css'), /\.site-shell \.info-item h3\s*\{\s*font-size:\s*var\(--type-h4\);\s*line-height:\s*var\(--leading-h4\);\s*\}/);
});
