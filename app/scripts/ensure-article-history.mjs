import { execFileSync } from 'node:child_process';

function git(args) {
  return execFileSync('git', args, {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
}

function ensureArticleHistory() {
  let shallow;
  try {
    shallow = git(['rev-parse', '--is-shallow-repository']) === 'true';
  } catch {
    if (process.env.WORKERS_CI_COMMIT_SHA) {
      throw new Error('Workers Builds needs a Git checkout to determine article modification dates.');
    }
    // An exported site without Git uses its saved editorial dates.
    return;
  }
  if (!shallow) return;

  // A shallow boundary can make Git report the checkout commit as an edit
  // of every article. Fetch ancestors of the exact revision being built.
  const revision = git(['rev-parse', 'HEAD']);
  console.log('Fetching Git history for article modification dates.');
  execFileSync('git', ['fetch', '--unshallow', '--no-tags', 'origin', revision], {
    stdio: ['ignore', 'inherit', 'inherit'], timeout: 120_000,
  });
  if (git(['rev-parse', '--is-shallow-repository']) !== 'false') {
    throw new Error('Cannot determine article modification dates from a shallow Git history.');
  }
}

ensureArticleHistory();
