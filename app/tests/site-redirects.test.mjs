import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import YAML from 'yaml';
import { renderRedirects } from '../scripts/site-redirects.mjs';

const site = 'https://example.com';
const rule = (from, to, status) => ({ from, to, ...(status ? { status } : {}) });

test('exports exact legacy paths, query strings, anchors and HTTP status codes', () => {
  const redirects = [
    rule('/old', '/new/'),
    rule('/old/', '/new/?section=one#two', '302'),
    rule('/old.html', 'https://example.net/new/', '308'),
  ];
  assert.equal(renderRedirects({ redirects }, site),
    '/old /new/ 301\n/old/ /new/?section=one#two 302\n/old.html https://example.net/new/ 308\n');
  assert.equal(renderRedirects({}, site), '');
  assert.equal(renderRedirects({ redirects: [] }, site), '');
});

test('rejects malformed rules and redirect loops before publication', () => {
  for (const invalid of [
    rule('/old/*', '/new/'),
    rule('/old/?x=1', '/new/'),
    rule('/old/:slug', '/new/'),
    rule('//old/', '/new/'),
    rule('/old/', '//example.net/'),
    rule('/old/', '/new/\n/extra / 301'),
    rule('/old/', 'javascript:alert(1)'),
    rule('/old/', 'https://user@example.net/new/'),
    rule('/old/', '/new/', '200'),
  ]) {
    assert.throws(() => renderRedirects({ redirects: [invalid] }, site), /Redirect row 1/);
  }
  assert.throws(() => renderRedirects({ redirects: [rule('/a', '/b'), rule('/a', '/c')] }, site), /Duplicate redirect source/);
  assert.throws(() => renderRedirects({ redirects: [rule('/a', '/a#anchor')] }, site), /Redirect loop/);
  assert.throws(() => renderRedirects({ redirects: [rule('/a', '/b'), rule('/b', site + '/a?query=1')] }, site), /Redirect loop/);
});

test('Pages CMS exposes the canonical redirect list under Global Elements', () => {
  const parse = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const config = YAML.parse(parse('../../.pages.yml'));
  const group = config.content.find(entry => entry.label === 'Globale Elementer');
  const editor = group.items.find(entry => entry.name === 'siteRedirects');
  assert.equal(editor.path, 'app/src/content/site-chrome/redirects.json');
  const [list] = editor.fields;
  assert.equal(list.name, 'redirects');
  assert.equal(list.list.max, 2000);
  assert.equal(list.list.collapsible.summary, '{from} → {to} ({status})');
  const [from, to, status] = list.fields;
  assert.ok(new RegExp(from.pattern).test('/old-page/'));
  assert.ok(!new RegExp(from.pattern).test('/old-page/*'));
  assert.ok(new RegExp(to.pattern).test('/new-page/#section'));
  assert.equal(status.default, '301');
  assert.deepEqual(status.options.values.map(option => option.name), ['301', '302', '303', '307', '308']);
  assert.doesNotThrow(() => renderRedirects(JSON.parse(parse('../src/content/site-chrome/redirects.json')), site));
});
