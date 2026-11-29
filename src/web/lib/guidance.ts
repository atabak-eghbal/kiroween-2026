export type Guidance = { headline: string; action: string };

/**
 * Mischief that guides: a playful headline, then (from the API) one plain sentence, then a clear next step.
 * The plain sentence is never rewritten here; only the headline and the next step are ours.
 */
const GITHUB_MIRROR = 'If the project has a public GitHub mirror, paste it directly, like github.com/owner/repo.';
const WHOLE_REPO = 'To examine the whole repository, paste the owner/repo shown above.';

const BY_CODE: Record<string, Guidance> = {
  invalid_repo: { headline: 'That is not a grave I recognize.', action: 'Try github.com/owner/repo or an npm package like morgan.' },
  owner_only: { headline: 'One name short of a séance.', action: 'Copy a repository link from that account, like github.com/expressjs/morgan.' },
  unsupported_host: { headline: 'The trail leaves GitHub.', action: 'Paste a public GitHub repository, like github.com/owner/repo, or enter its npm package name.' },
  invalid_npm: { headline: 'The package label is smudged.', action: 'Try morgan, @scope/name, or npmjs.com/package/morgan.' },
  npm_not_found: { headline: 'No package by that name.', action: 'Check the package spelling, or paste its GitHub link, like github.com/owner/repo.' },
  npm_repository_missing: { headline: 'The trail goes cold.', action: 'If you know its public GitHub repository, paste it directly, like github.com/owner/repo.' },
  npm_repository_unsupported: { headline: 'The trail leaves GitHub.', action: GITHUB_MIRROR },
  npm_repository_invalid: { headline: 'The address is smudged.', action: 'Paste the project’s public GitHub repository, like github.com/owner/repo.' },
  npm_subdirectory: { headline: 'One room in a larger crypt.', action: WHOLE_REPO },
  npm_root_mismatch: { headline: 'A different name on the headstone.', action: WHOLE_REPO },
  npm_unavailable: { headline: 'The registry is quiet.', action: 'Try the same package again in a minute, or paste its GitHub repository directly.' },
  not_found: { headline: 'This repo has crossed over… or never existed.', action: 'Check the owner and repository names, or try github.com/expressjs/morgan.' },
  no_package_json: { headline: 'Nothing here to resurrect.', action: 'Try a repository with a root package.json, like github.com/expressjs/morgan.' },
  invalid_package_json: { headline: 'The spellbook is smudged.', action: 'Try another repository, or fix its package.json first.' },
  no_commits: { headline: 'A grave with no body.', action: 'Try a repository that has commits.' },
  rate_limited: { headline: 'The spirits need a breather.', action: 'Wait a little, then try again.' },
  github_unavailable: { headline: 'The spirits are not answering.', action: 'Try again in a minute.' },
  internal: { headline: 'Something stirred in the wrong crypt.', action: 'Try again in a minute.' },
  offline: { headline: 'The line to the other side went quiet.', action: 'Check your connection, then try again.' },
  unreadable: { headline: 'The spirits are speaking in tongues.', action: 'Try again in a minute.' },
};

/**
 * `context.pair` is a validated `owner/repo` the web layer already holds (never parsed from a sentence). Without it the
 * two "whole repository" actions point at the pair named in the message above.
 */
export function guidanceFor(code: string, context: { pair?: string } = {}): Guidance {
  const found = BY_CODE[code] ?? { headline: 'Something went bump in the night.', action: 'Try again in a minute.' };
  if ((code === 'npm_subdirectory' || code === 'npm_root_mismatch') && context.pair !== undefined) {
    return { headline: found.headline, action: `To examine the whole repository, enter ${context.pair}.` };
  }
  return found;
}

/** Errors worth a retry button: the same input may work later. */
export const isRetryable = (code: string): boolean => ['rate_limited', 'github_unavailable', 'npm_unavailable', 'internal', 'offline', 'unreadable'].includes(code);

/** Permanent input, missing-project and unsupported-project errors: the user must change the field. */
export const isEditable = (code: string): boolean =>
  [
    'invalid_repo',
    'owner_only',
    'unsupported_host',
    'invalid_npm',
    'npm_not_found',
    'npm_repository_missing',
    'npm_repository_unsupported',
    'npm_repository_invalid',
    'npm_subdirectory',
    'npm_root_mismatch',
    'not_found',
    'no_package_json',
  ].includes(code);
