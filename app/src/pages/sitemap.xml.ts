import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { authorPagePath } from '../lib/article';
import { site } from '../config/site';
import { glossary } from '../lib/terminology';
export const GET: APIRoute = async () => {
  const pages = await getCollection('pages');
  const urls = pages
    .filter(({ data }) => data.kind !== 'utility' && !data.seo.noindex)
    .map(({ data }) => `${site.url}/${data.slug === 'home' ? '' : data.slug + '/'}`);
  const authors = await getCollection('authors', entry => Boolean(entry.data.ownPage));
  urls.push(...authors.map(entry => site.url + authorPagePath(entry.data)));
  if (!glossary.seo?.noindex) urls.push(`${site.url}/begreper/`);
  urls.push(`${site.url}/konverteringsratekalkulator/`, `${site.url}/seo-kalkulator/`);
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(url => `<url><loc>${url}</loc></url>`).join('')}</urlset>`, { headers: { 'Content-Type': 'application/xml' } });
};
