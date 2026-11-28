export type Guidance = { headline: string; action: string };

/**
 * Mischief that guides: a playful headline, then (from the API) one plain sentence, then a clear next step.
 * The plain sentence is never rewritten here; only the headline and the next step are ours.
 */
const BY_CODE: Record<string, Guidance> = {
  invalid_repo: { headline: 'That is not a grave I recognize.', action: 'Paste a link like github.com/owner/repo.' },
  not_found: { headline: 'This repo has crossed over… or never existed.', action: 'Paste a public GitHub URL.' },
  no_package_json: { headline: 'Nothing here to resurrect.', action: 'Try a repository with a package.json at its root.' },
  invalid_package_json: { headline: 'The spellbook is smudged.', action: 'Try another repository, or fix its package.json first.' },
  no_commits: { headline: 'A grave with no body.', action: 'Try a repository that has commits.' },
  rate_limited: { headline: 'The spirits need a breather.', action: 'Wait a little, then try again.' },
  github_unavailable: { headline: 'The spirits are not answering.', action: 'Try again in a minute.' },
  internal: { headline: 'Something stirred in the wrong crypt.', action: 'Try again in a minute.' },
  offline: { headline: 'The line to the other side went quiet.', action: 'Check your connection, then try again.' },
  unreadable: { headline: 'The spirits are speaking in tongues.', action: 'Try again in a minute.' },
};

export const guidanceFor = (code: string): Guidance =>
  BY_CODE[code] ?? { headline: 'Something went bump in the night.', action: 'Try again in a minute.' };

/** Errors worth a retry button: the same input may work later. */
export const isRetryable = (code: string): boolean => ['rate_limited', 'github_unavailable', 'internal', 'offline', 'unreadable'].includes(code);
