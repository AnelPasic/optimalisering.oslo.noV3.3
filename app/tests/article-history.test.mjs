
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';

const prepareHistory = fileURLToPath(new URL('../scripts/ensure-article-history.mjs', import.meta.url));
const dateModule = new URL('../src/lib/article-modified-on.ts', import.meta.url).href;

function git(cwd, args, date) {
  return execFileSync('git', args, {
    cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
    env: date ? { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } : process.env,
  }).trim();
}

test('shallow production checkout resolves the article edit date, not the checkout date', () => {
  const directory = mkdtempSync(join(tmpdir(), 'article-history-'));
  try {
    const source = join(directory, 'source');
    const checkout = join(directory, 'checkout');
    mkdirSync(source);
    git(source, ['init', '-q']);
    git(source, ['config', 'user.name', 'Article test']);
    git(source, ['config', 'user.email', 'article-test@example.invalid']);

    const article = join(source, 'src/content/pages/managed-articles/innsikt-fixture.json');
    mkdirSync(dirname(article), { recursive: true });
    writeFileSync(article, '{}');
    git(source, ['add', '.']);
    git(source, ['commit', '-qm', 'Edit article'], '2026-12-09T23:30:00Z');
    writeFileSync(join(source, 'other.txt'), 'A newer, unrelated change.');
    git(source, ['add', 'other.txt']);
    git(source, ['commit', '-qm', 'Edit another file'], '2026-12-11T09:00:00Z');

    git(directory, ['clone', '--quiet', '--depth=1', pathToFileURL(source).href, checkout]);
    const revision = git(checkout, ['rev-parse', 'HEAD']);
    assert.equal(git(checkout, ['rev-parse', '--is-shallow-repository']), 'true');
    execFileSync(process.execPath, [prepareHistory], {
      cwd: checkout, stdio: 'pipe', env: { ...process.env, WORKERS_CI_COMMIT_SHA: revision },
    });
    assert.equal(git(checkout, ['rev-parse', 'HEAD']), revision);
    assert.equal(git(checkout, ['rev-parse', '--is-shallow-repository']), 'false');
    const evaluateDate = 'import { resolveModifiedOn } from ' + JSON.stringify(dateModule) +
      '; console.log(resolveModifiedOn("innsikt/fixture", "2026-12-09"));';
    const date = execFileSync(process.execPath, ['--input-type=module', '--eval', evaluateDate], {
      cwd: checkout, encoding: 'utf8',
    }).trim();
    assert.equal(date, '2026-12-10');
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});