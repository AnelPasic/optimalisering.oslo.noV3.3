import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import YAML from 'yaml';
import { navigationLabel } from '../src/lib/navigation-label.ts';
import { assertPreservedContent, entryForFile, cmsJsonSave } from './helpers/pages-cms-json.ts';
import { pageSchema } from '../src/lib/content-schema.ts';
import { authorHref, authorProfileData, authorSchema } from '../src/lib/article.ts';
import { resolveModifiedOn } from '../src/lib/article-modified-on.ts';
import { resolvePageList } from '../src/lib/page-list.ts';
import { contentWidthsSchema, sectionWidthSchema } from '../src/lib/section-width.ts';

const articleSource = (slug: string) => JSON.parse(readFileSync(
  new URL(`../src/content/pages/managed-articles/innsikt-${slug}.json`, import.meta.url), 'utf8'
));
const seoSource = () => JSON.parse(readFileSync(new URL('../src/content/pages/seo.json', import.meta.url), 'utf8'));

test('article metadata accepts optional dates and multiple authors, and rejects invalid dates', () => {
  const page = articleSource('sokeordsanalyse-sok-som-gir-kunder');
  const article = {
    layout: 'editorial', authors: ['ola', 'kari'], publishedOn: '2026-11-23', updatedOn: '2026-12-08',
    primaryService: 'seo', secondaryServices: ['aio-optimalisering'],
  };
  assert.deepEqual(pageSchema.parse({ ...page, article }).article?.authors, ['ola', 'kari']);
  assert.equal(pageSchema.safeParse({ ...page, article: { ...article, publishedOn: '2026-02-30' } }).success, false);
  assert.equal(pageSchema.safeParse({ ...page, article: { ...article, updatedOn: '2026-10-01' } }).success, false);
  const { article: _article, ...legacy } = page;
  assert.equal(pageSchema.parse(legacy).article, undefined);
});

test('automatic article lists match primary and secondary services before the limit', () => {
  const items = [
    { slug: 'innsikt/a', kind: 'article', title: 'A', intro: '', listing: { order: 1 }, article: { primaryService: 'seo' } },
    { slug: 'innsikt/b', kind: 'article', title: 'B', intro: '', listing: { order: 2 }, article: { primaryService: 'lokal-seo', secondaryServices: ['seo'] } },
    { slug: 'innsikt/c', kind: 'article', title: 'C', intro: '', listing: { order: 0 }, article: { primaryService: 'konvertering' } },
    { slug: 'innsikt/d', kind: 'article', title: 'D', intro: '', listing: { order: 0, visible: false }, article: { primaryService: 'seo' } },
  ];
  assert.deepEqual(resolvePageList({ source: 'articles', currentService: true, limit: 2 }, items, 'public', [], 'seo')
    .map(item => item.slug), ['innsikt/a', 'innsikt/b']);
  assert.deepEqual(resolvePageList({ source: 'articles', currentService: true }, items), []);
});

test('SEO places its contextual article list after the existing FAQ', () => {
  const page = seoSource();
  const faq = page.sections.findIndex((section: { element?: string }) => section.element === 'sporsmal');
  assert.equal(page.sections[faq + 1]?.id, 'seo-artikler');
  assert.equal(page.sections[faq + 1]?.pageList?.currentService, true);
});

test('new metadata round-trips through the page editor and legacy copy is preserved', () => {
  const file = 'app/src/content/pages/managed-articles/innsikt-sokeordsanalyse-sok-som-gir-kunder.json';
  const cms = YAML.parse(readFileSync(new URL('../../.pages.yml', import.meta.url), 'utf8'));
  const entry = entryForFile(cms, file);
  const original = articleSource('sokeordsanalyse-sok-som-gir-kunder');
  const article = { ...original.article, authors: ['en', 'to'], publishedOn: '2026-12-01', updatedOn: '2026-12-09',
    showContents: false, keyPoints: ['Velg riktig side.'] };
  const saved = JSON.parse(cmsJsonSave(original, { ...original, article }, entry, cms));
  assertPreservedContent(original.sections, saved.sections);
  assert.equal(saved.slug, original.slug);
  const parsed = pageSchema.parse(saved);
  assert.deepEqual(parsed.article?.authors, ['en', 'to']);
  assert.equal(parsed.article?.publishedOn, '2026-12-01');
  assert.equal(parsed.article?.updatedOn, '2026-12-09');
  assert.throws(() => cmsJsonSave(original, { ...original, article: { ...article, updatedOn: '' } }, entry, cms), /updatedOn: required/);
  assert.equal(parsed.article?.showContents, false);
});

test('author profiles can use a public page and keep one author identity', () => {
  const author = authorSchema.parse({ slug: 'anel-pasic', name: 'Anel Pasic', ownPage: true,
    profileUrl: 'https://no.linkedin.com/in/anel-pasic', expertise: [{ label: 'SEO', href: '/seo/' }] });
  assert.equal(authorHref(author), '/forfatter/anel-pasic/');
  const profile = authorProfileData(author, 'https://example.com');
  assert.equal(profile.mainEntity['@id'], 'https://example.com/forfatter/anel-pasic/#person');
  assert.deepEqual(profile.mainEntity.sameAs, ['https://no.linkedin.com/in/anel-pasic']);
  assert.equal(authorHref({ ...author, ownPage: false }), author.profileUrl);
});

test('missing source history needs a reliable modification or publication date', () => {
  assert.equal(resolveModifiedOn('innsikt/fixture-without-history', '2026-12-09', '2026-11-30'), '2026-12-09');
  assert.equal(resolveModifiedOn('innsikt/fixture-without-history', undefined, '2026-11-30'), '2026-11-30');
  assert.throws(() => resolveModifiedOn('innsikt/fixture-without-history'), /last modified date/);
});

test('sidebar CTA is optional and only accepts safe, complete links', () => {
  const page = articleSource('sokeordsanalyse-sok-som-gir-kunder');
  const settings = page.article;
  assert.equal(pageSchema.parse(page).article?.sidebarCta?.href, '/seo/');
  assert.equal(pageSchema.parse({ ...page, article: { ...settings, sidebarCta: {} } }).article?.sidebarCta, undefined);
  assert.equal(pageSchema.safeParse({ ...page, article: { ...settings, sidebarCta: { ...settings.sidebarCta, href: 'javascript:alert(1)' } } }).success, false);
});

test('site appearance round-trips service, article and sidebar widths independently', () => {
  const file = 'app/src/content/site-chrome/appearance.json';
  const cms = YAML.parse(readFileSync(new URL('../../.pages.yml', import.meta.url), 'utf8'));
  const appearance = JSON.parse(readFileSync(new URL('../src/content/site-chrome/appearance.json', import.meta.url), 'utf8'));
  const widths = { service: 'golden', article: 'full', articleToc: 'wide' };
  const saved = JSON.parse(cmsJsonSave(appearance, { ...appearance, contentWidths: widths }, entryForFile(cms, file), cms));
  assert.deepEqual(contentWidthsSchema.parse(saved.contentWidths), widths);
  assert.equal(sectionWidthSchema.parse('default'), undefined);
  assert.equal(sectionWidthSchema.parse('full'), 'full');
  assert.equal(contentWidthsSchema.safeParse({ articleToc: 'half' }).success, false);
});

test('the article editor places both styled summary fields after Hero and preserves the list summary', () => {
  const file = 'app/src/content/pages/managed-articles/innsikt-sokeordsanalyse-sok-som-gir-kunder.json';
  const cms = YAML.parse(readFileSync(new URL('../../.pages.yml', import.meta.url), 'utf8'));
  const entry = entryForFile(cms, file);
  const fields = entry.fields.map((field: { name: string }) => field.name);
  assert.equal(fields[fields.indexOf('hero') + 1], 'articleSummary');
  const original = articleSource('sokeordsanalyse-sok-som-gir-kunder');
  const articleSummary = {
    summary: { text: 'En kort **oppsummering**.', style: 'soft', surface: 'info' },
    quickAnswer: { text: 'Et direkte svar.', style: 'plain', surface: 'neutral' },
  };
  const saved = JSON.parse(cmsJsonSave(original, { ...original, articleSummary }, entry, cms));
  const parsed = pageSchema.parse(saved);
  assert.deepEqual(parsed.articleSummary, articleSummary);
  assertPreservedContent(original.listing, saved.listing);
  assert.equal(pageSchema.parse({ ...saved, articleSummary: { summary: { text: '  ' } } }).articleSummary?.summary?.text, undefined);
  assert.equal(pageSchema.safeParse({ ...saved, articleSummary: { summary: { text: 'Tekst', style: 'unknown' } } }).success, false);
  const list = { source: 'articles', mode: 'automatic' };
  assert.equal(resolvePageList(list, [parsed])[0]?.summary, parsed.listing?.summary);
  const blankListing = pageSchema.parse({ ...saved, listing: { ...saved.listing, summary: '  ' } });
  assert.equal(resolvePageList(list, [blankListing])[0]?.summary, parsed.intro);
});

test('breadcrumbs use the current menu label for the matching page, including submenu links', () => {
  const child = { label: 'SEO', href: '/seo/' };
  const navigation = [{ label: 'Synlighet', href: '/synlighet/', mega: { columns: [{ links: [child] }] } }];
  assert.equal(navigationLabel(navigation, '/seo'), 'SEO');
  assert.equal(navigationLabel(navigation, '/synlighet/'), 'Synlighet');
  child.label = 'Søkemotoroptimalisering';
  assert.equal(navigationLabel(navigation, '/seo/'), 'Søkemotoroptimalisering');
  assert.equal(navigationLabel([{ label: 'Snarvei', href: '/seo/#priser' }], '/seo/'), undefined);
});

test('service date is optional and the saved toggle accepts an author and an ISO date', () => {
  const schema = pageSchema;
  const page = seoSource();
  const serviceByline = { showDate: true, updatedOn: '2026-12-09', authors: ['ola'] };
  const { serviceByline: _saved, ...legacy } = page;
  assert.equal(schema.parse(legacy).serviceByline?.showDate, undefined);
  assert.deepEqual(schema.parse({ ...page, serviceByline }).serviceByline, serviceByline);
  assert.equal(schema.parse({ ...page, serviceByline: { ...serviceByline, showDate: false } }).serviceByline?.showDate, false);
  assert.equal(schema.safeParse({ ...page, serviceByline: { updatedOn: '2026-02-30' } }).success, false);
});
