import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { loadPageFile, pageFilePaths } from './helpers/page-sources.ts';
import { safeCmsHref } from '../src/lib/cms-link-choice.ts';

const appDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const root = join(appDir, '..');
const read = (path: string) => readFileSync(path, 'utf8');
const footer = JSON.parse(read(join(appDir, 'src/content/site-chrome/footer.json')));

test('footer keeps Synlighet / Optimalisering / Kom i gang as independent CMS groups', () => {
  assert.deepEqual(footer.footerGroups.map((g: {heading: string}) => g.heading),
    ['Synlighet', 'Optimalisering', 'Kom i gang']);
  assert.ok(footer.footerGroups.every((g: {links: unknown[]}) => g.links.length >= 2));

  for (const path of ['/personvern/', '/vilkar/', '/begreper/']) {
    assert.ok(footer.footerLegalLinks.some((x: {href:string}) => x.href === path));
  }
});

test('all CMS footer links and category heading URLs point at existing local pages', () => {
  const paths = new Set(pageFilePaths().map(file => {
    const { slug } = loadPageFile(file);
    return slug === 'home' ? '/' : '/' + slug + '/';
  }));
  if (existsSync(join(appDir, 'src/pages/begreper.astro'))) paths.add('/begreper/');
  const destinations = [
    ...footer.footerGroups.flatMap((group: { headingHref?: string; links: { href: string }[] }) =>
      [...group.links.map(link => link.href), ...(group.headingHref ? [group.headingHref] : [])]),
    ...footer.footerLegalLinks.map((link: { href: string }) => link.href),
  ];
  for (const url of destinations) {
    assert.ok(safeCmsHref(url) && url.startsWith('/'), 'Unsafe footer URL: ' + url);
    assert.ok(paths.has(new URL(url, 'https://example.test').pathname), 'Missing route for footer destination: ' + url);
  }
});

test('footer links render from dedicated global JSON and work with stock Pages CMS', () => {
  const view = read(join(appDir, 'src/components/HomeFooter.astro'));
  const css = read(join(appDir, 'src/styles/shared.css'));
  const cms = read(join(root, '.pages.yml'));
  assert.match(view, /footerGroups\.map/);
  assert.match(view, /footerLegalLinks/);
  assert.match(view, /group\.headingHref/);
  assert.doesNotMatch(view, /preview-tag|previewLabel/);
  assert.match(css, /footer-grid--columns/);
  assert.match(css, /footer-group-title a/);
  assert.match(cms, /label: Globale Elementer/);
  assert.match(cms, /label: Global Innhold/);
  assert.match(cms, /name: headingHref/);
  assert.match(cms, /name: footerLegalLinks/);
});

test('footer inherits the selected daisyUI text color and defaults to secondary', () => {
  const view=read(join(appDir,'src/components/HomeFooter.astro'));
  const styles=read(join(appDir,'src/styles/shared.css'));
  assert.match(view, /surfaceClasses\(surface \?\? 'secondary'\)/);
  assert.match(styles, /\.site-shell \.footer-grid p, \.site-shell \.footer-bottom \{ color: inherit; \}/);
  assert.doesNotMatch(styles, /\.site-shell \.site-footer \{[^}]*background:/);
  assert.doesNotMatch(styles, /\.site-shell \.footer-brand \{ color: var\(--color-base-100\)/);
  assert.doesNotMatch(styles, /--color-footer-(?:accent|muted|preview)/);
  assert.doesNotMatch(read(join(appDir,'src/styles/app.css')), /--color-footer-(?:accent|muted|preview)/);
  assert.doesNotMatch(read(join(appDir,'src/styles/header-navigation.css')), /--color-footer-(?:accent|muted|preview)/);
});
