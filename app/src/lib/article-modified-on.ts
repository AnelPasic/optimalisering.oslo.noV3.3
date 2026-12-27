import { execFileSync } from 'node:child_process';

const osloDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Oslo', dateStyle: 'short' });
let completeHistory: boolean | undefined;

export function gitModifiedOn(filename?: string): string | undefined {
  let fromGit: string | undefined;
  try {
    completeHistory ??= execFileSync('git', ['rev-parse', '--is-shallow-repository'], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }).trim() === 'false';
    if (filename && completeHistory) {
      const committedAt = execFileSync('git', ['log', '-1', '--format=%cI', '--', filename], {
        encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
      if (committedAt) fromGit = osloDate.format(new Date(committedAt));
    }
  } catch {
    // Exports without Git history use the date saved in Pages CMS.
  }
  return fromGit;
}

export function resolveModifiedOn(slug: string, recorded?: string, published?: string): string {
  const filename = /^innsikt\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
    ? 'src/content/pages/managed-articles/' + slug.replace('/', '-') + '.json' : undefined;
  const modifiedOn = gitModifiedOn(filename) ?? recorded ?? published;
  if (!modifiedOn) throw new Error(slug + ': set the last modified date in the article metadata.');
  return modifiedOn;
}
