import { npmPackageUrl, parseProjectInput } from './project-input.js';
import type { ProjectInput } from './project-input.js';
import type { RepoRef, Result } from './types.js';

/** Message of the GitHub-only parser (badge endpoint, recorder, `/r/:owner/:repo`). The autopsy API uses the input contract. */
export const INVALID_REPO_MESSAGE = 'Paste a GitHub repository URL, like github.com/owner/repo.';

/**
 * GitHub-only wrapper over the shared input grammar. It keeps the `RepoRef` contract for callers that cannot take an
 * npm package, so every npm form (and every other rejection) is the same plain error.
 */
export function parseRepoRef(input: string): Result<RepoRef> {
  const parsed = parseProjectInput(input);
  if (!parsed.ok || parsed.value.kind !== 'github') return { ok: false, error: INVALID_REPO_MESSAGE };
  // Casing is kept as typed; GitHub's canonical casing replaces it once evidence is fetched.
  return { ok: true, value: parsed.value.ref };
}

/** Case-insensitive identity of a repository, for caching and comparison. */
export function repoKey(ref: RepoRef): string {
  return `${ref.owner}/${ref.repo}`.toLowerCase();
}

/** The `repo` query value the browser sends: the lower-case key for GitHub, the canonical package page for npm. */
export function apiRepoParam(input: ProjectInput): string {
  return input.kind === 'github' ? repoKey(input.ref) : npmPackageUrl(input.name);
}
