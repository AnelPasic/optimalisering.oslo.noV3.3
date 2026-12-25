import { readFileSync, writeFileSync } from 'node:fs';

const source = new URL('../src/content/site-chrome/redirects.json', import.meta.url);
const httpStatuses = new Set(['301', '302', '303', '307', '308']);
const invalidUrlCharacters = /[\s\\\p{C}]/u;
const exactPath = /^\/(?!\/)[^?#:*]*$/u;

/**
 * @param {object} document Pages CMS redirect data
 * @param {string | URL} [site] The canonical origin, for detecting same-site loops
 */
export function renderRedirects(document, site = 'https://example.invalid') {
  if (!document || typeof document !== 'object' || Array.isArray(document)) {
    throw new Error('redirects.json must contain an object');
  }
  const rules = 'redirects' in document ? document.redirects : [];
  if (!Array.isArray(rules) || rules.length > 2000) {
    throw new Error('redirects.json must contain a list of at most 2000 redirects');
  }

  const origin = new URL(site).origin;
  const targets = new Map();
  const lines = rules.map((rule, index) => {
    const { from, to, status = '301' } = rule ?? {};
    const row = 'Redirect row ' + (index + 1);
    if (typeof from !== 'string' || !exactPath.test(from) || invalidUrlCharacters.test(from) ||
      URL.parse(from, origin)?.pathname !== from) {
      throw new Error(row + ' needs an exact source path, such as /old-page/');
    }

    const target = typeof to === 'string' && !invalidUrlCharacters.test(to) &&
      (/^\/(?!\/)/u.test(to) || /^https?:\/\//iu.test(to)) ? URL.parse(to, origin) : null;
    if (!target || !['http:', 'https:'].includes(target.protocol) || target.username || target.password) {
      throw new Error(row + ' needs a destination path or an HTTP(S) URL');
    }
    if (!httpStatuses.has(status)) throw new Error(row + ' has an invalid HTTP status');
    if (targets.has(from)) throw new Error('Duplicate redirect source: ' + from);

    const line = [from, to, status].join(' ');
    if (line.length > 1000) throw new Error(row + ' exceeds the 1000-character limit');
    targets.set(from, target.origin === origin ? target.pathname : undefined);
    return line;
  });

  const checked = new Set();
  for (const from of targets.keys()) {
    const chain = new Set();
    let path = from;
    while (path && targets.has(path) && !checked.has(path)) {
      if (chain.has(path)) throw new Error('Redirect loop: ' + [...chain, path].join(' → '));
      chain.add(path);
      path = targets.get(path);
    }
    for (const visited of chain) checked.add(visited);
  }

  return lines.length ? lines.join('\n') + '\n' : '';
}

/** @param {string | URL} site */
export function siteRedirects(site) {
  return {
    name: 'site-redirects',
    hooks: {
      'astro:build:done': ({ dir }) => {
        const redirects = renderRedirects(JSON.parse(readFileSync(source, 'utf8')), site);
        if (redirects) writeFileSync(new URL('_redirects', dir), redirects, { flag: 'wx' });
      },
    },
  };
}
