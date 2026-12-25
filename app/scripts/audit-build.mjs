import {getHomepageBlock,getHomepageBlocks,isHomepageSectionVisible} from '../src/lib/home-builder.ts';
import assert from 'node:assert/strict';
import { videoSchema } from '../src/lib/media-video.ts';
import { authorPagePath, authorSchema } from '../src/lib/article.ts';
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { stripTerminologyLinks } from './terminology-markup.mjs';
import { hasRichMarkdown, renderSafeMarkdown } from '../src/lib/rich-markdown.ts';

// Dynamic editorial pages live in isolated folders; all rendered URLs still need full audit.
const pageDirs=['src/content/pages','src/content/pages/managed-services','src/content/pages/managed-articles'];
const pages = pageDirs.flatMap(dir => readdirSync(dir).filter(f=>f.endsWith('.json')).map(f=>JSON.parse(readFileSync(resolve(dir,f),'utf8'))));
const duplicateSlugs=new Set();
for(const page of pages){if(duplicateSlugs.has(page.slug))throw new Error('Duplicate page slug in audit: '+page.slug);duplicateSlugs.add(page.slug);}
for(const page of pages)if(page.kind==='home'){page.sections=getHomepageBlocks(page).filter(isHomepageSectionVisible);}
const paths = new Map(pages.map(page => [page.slug === 'home' ? '/' : `/${page.slug}/`, page]));
// The editorial glossary has its own structured source, rather than page JSON.
paths.set('/begreper/', { slug: 'begreper', sections: [], seo: JSON.parse(readFileSync('src/content/terminology/glossary.json','utf8')).seo });
paths.set('/design-system/', { slug: 'design-system', sections: [], seo: { noindex: true } });
paths.set('/design-system/global-elements/', { slug: 'design-system/global-elements', sections: [], seo: { noindex: true } });
paths.set('/design-system/proof-list/', { slug: 'design-system/proof-list', sections: [], seo: { noindex: true } });
paths.set('/konverteringsratekalkulator/', { slug: 'konverteringsratekalkulator', sections: [] });
paths.set('/seo-kalkulator/', { slug: 'seo-kalkulator', sections: [] });
paths.set('/takk/', { slug: 'takk', sections: [], seo: { noindex: true } });
const authorDirectory = 'src/content/authors';
for (const file of readdirSync(authorDirectory).filter(file => file.endsWith('.json'))) {
  const author = authorSchema.parse(JSON.parse(readFileSync(resolve(authorDirectory, file), 'utf8')));
  if (author.ownPage) {
    const path = authorPagePath(author);
    paths.set(path, { slug: path.slice(1, -1), sections: [] });
  }
}
const documents = new Map();
const titles = new Set();
let linksChecked = 0;
for (const [url, page] of paths) {
  const file = resolve('dist', page.slug === 'home' ? 'index.html' : `${page.slug}/index.html`);
  assert.ok(existsSync(file), `Missing output: ${url}`);
  const html = readFileSync(file, 'utf8');
  documents.set(url, html);
  assert.equal((html.match(/<h1(?:\s|>)/g) ?? []).length, 1, `${url}: exactly one H1`);
  const title = html.match(/<title>(.*?)<\/title>/s)?.[1];
  assert.ok(title && !titles.has(title), `${url}: unique page title`);
  titles.add(title);
  assert.ok(html.includes('name="description"'), `${url}: description`);
  assert.ok(html.includes(`href="https://optimalisering.oslo.no${url}"`), `${url}: canonical`);
  assert.ok(html.includes('lang="nb"'), `${url}: Norwegian document language`);
  assert.equal(html.includes('content="noindex, nofollow"'), page.seo?.noindex === true, `${url}: source-owned page noindex only; Cloudflare owns global indexing`);
  assert.ok(!/P10[1-5]|Oslo Privatklinikk|Tankeverksted|Oracles|Beck Maskin|Gram Car Carriers/.test(html), `${url}: no unapproved proof`);
  if (!['home', 'priser', 'synlighet', 'konverteringsoptimalisering'].includes(page.slug)) assert.ok(!/4[\s,.]?490|6[\s,.]?990/.test(html), `${url}: frozen exploratory prices`);
  const entities = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" };
  const normalizedText = value => stripTerminologyLinks(value).replace(/<[^>]*>/g, ' ').replace(/&(amp|lt|gt|quot|apos);/g, match => entities[match]).replace(/&#(\d+);/g, (_match, number) => String.fromCodePoint(Number(number))).replace(/\s+/g, ' ').trim();
  const text = normalizedText(html);
  for (const section of (page.sections ?? []).filter(section=>section.visibility!=='hidden')) {
    const packages = getHomepageBlock(paths.get('/'),'packages').content;
    const body = page.slug === 'priser' && section.id === 'kostnader' ? [
      `${packages.adBudgetNote} ${packages.externalCostsNote.replace('kommer i tillegg', 'kommer også i tillegg')}`,
      packages.separateWorkNote, packages.capacityNote,
    ] : section.body ?? [];
    for (const paragraph of body) assert.ok(text.includes(normalizedText(hasRichMarkdown(paragraph)?renderSafeMarkdown(paragraph):paragraph)), `${url}: semantic paragraph hidden in ${section.id}`);
  }
}
for (const [url, html] of documents) {
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length, `${url}: unique element IDs`);
  for (const match of html.matchAll(/<a\s[^>]*href="([^"]+)"/g)) {
    const href = match[1];
    if (!href.startsWith('/') && !href.startsWith('#')) continue;
    const target = new URL(href.replace(/&amp;/g, '&'), `https://optimalisering.oslo.no${url}`);
    // A canonical page may be linked without its final slash; still verify
    // the actual destination exists. This is not a blanket broken-link exemption.
    const canonical = target.pathname === '/' || target.pathname.endsWith('/') ? target.pathname : target.pathname + '/';
    const resolvedPath = paths.has(target.pathname) ? target.pathname : canonical;
    if (!paths.has(resolvedPath) && !target.hash && videoSchema.shape.src.safeParse(target.pathname).success) {
      const file = statSync(resolve('dist', '.' + target.pathname), { throwIfNoEntry: false });
      assert.ok(file?.isFile() && file.size > 0, `${url}: missing built video ${href}`);
      linksChecked++;
      continue;
    }
    assert.ok(paths.has(resolvedPath), `${url}: broken link ${href}`);
    if (resolvedPath !== target.pathname) console.warn(`${url}: noncanonical but existing internal link ${href} (prefer ${resolvedPath})`);
    if (target.hash) assert.ok(documents.get(resolvedPath).includes(`id="${target.hash.slice(1)}"`), `${url}: missing anchor ${href}`);
    linksChecked++;
  }
}
assert.ok(existsSync('dist/404.html'));
assert.ok(readFileSync('dist/robots.txt', 'utf8').includes('Allow: /'));
console.log(`Static QA passed: ${paths.size} pages, ${linksChecked} internal links/anchors, titles, canonicals, IDs, Cloudflare-managed indexing and proof/price limits.`);
