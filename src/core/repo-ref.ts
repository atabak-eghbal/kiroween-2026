import type { RepoRef, Result } from './types.js';

export const INVALID_REPO_MESSAGE = 'Paste a GitHub repository URL, like github.com/owner/repo.';

// Host prefix is optional (bare `owner/repo`), but a scheme is only accepted together with github.com,
// so `https://gitlab.com/a/b` and `http://x/y` are rejected instead of misread as owner/repo.
const REPO_PATTERN =
  /^(?:(?:https?:\/\/)?(?:www\.)?github\.com\/)?([A-Za-z0-9-]{1,39})\/([A-Za-z0-9._-]{1,100}?)(?:\.git)?(?:[/?#][\s\S]*)?$/i;

export function parseRepoRef(input: string): Result<RepoRef> {
  const match = REPO_PATTERN.exec(input.trim());
  const owner = match?.[1];
  const repo = match?.[2];
  if (owner === undefined || repo === undefined || repo === '.' || repo === '..' || repo.toLowerCase() === '.git') {
    return { ok: false, error: INVALID_REPO_MESSAGE };
  }
  // Casing is kept as typed; GitHub's canonical casing replaces it once evidence is fetched.
  return { ok: true, value: { owner, repo } };
}

/** Case-insensitive identity of a repository, for caching and comparison. */
export function repoKey(ref: RepoRef): string {
  return `${ref.owner}/${ref.repo}`.toLowerCase();
}
