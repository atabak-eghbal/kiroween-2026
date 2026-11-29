import { z } from 'zod';
import { PackageJsonSchema } from '../core/types.js';
import type { PackageJson, RepoFacts, RepoRef, Result } from '../core/types.js';
import { readJson, request, statusError } from './http.js';
import type { SourceDeps, SourceError, SourceErrorKind } from './http.js';
import { parseTravisNodeVersions } from './travis.js';
import { detectPackageManager } from '../core/package-manager.js';
import type { LockfileName } from '../core/types.js';

/** Lockfile text beyond this is not parsed: it would not fit the function's time and memory (Requirement 2.13). */
export const MAX_LOCKFILE_CHARS = 20_000_000;

/** The lockfile text of the detected package manager, `{ unknown }` when it could not be read, null when there is none. */
export type LockfileText = { file: LockfileName; text: string } | { unknown: true } | null;

const API = 'https://api.github.com';
const MINUTE_MS = 60_000;

export type GithubErrorKind = SourceErrorKind | 'empty-repository' | 'no-package-json' | 'invalid-package-json' | 'root-mismatch';
export type GithubError = Omit<SourceError, 'kind'> & { kind: GithubErrorKind };

export type GithubFacts = {
  repo: RepoFacts;
  lastCommit: { sha: string; date: string; url: string };
  tree: { paths: string[]; truncated: boolean };
  packageJson: PackageJson;
  nvmrc: string | null;
  travisNodeVersions: string[];
  lockfile: LockfileText;
};

const RepoResponse = z.object({
  name: z.string(),
  owner: z.object({ login: z.string() }),
  default_branch: z.string(),
  archived: z.boolean(),
  private: z.boolean().optional(),
  stargazers_count: z.number().int().nonnegative(),
  forks_count: z.number().int().nonnegative(),
  open_issues_count: z.number().int().nonnegative(),
  license: z.object({ spdx_id: z.string().nullable().optional(), name: z.string().nullable().optional() }).nullable().optional(),
  html_url: z.string().regex(/^https:\/\//),
});

const CommitsResponse = z.array(
  z.object({
    sha: z.string(),
    html_url: z.string().regex(/^https:\/\//),
    commit: z.object({
      committer: z.object({ date: z.string() }).nullable().optional(),
      author: z.object({ date: z.string() }).nullable().optional(),
    }),
  }),
);

const TreeResponse = z.object({
  tree: z.array(z.object({ path: z.string(), type: z.string() })),
  truncated: z.boolean(),
});

const ContentsResponse = z.object({ type: z.string(), encoding: z.string().optional(), content: z.string().optional() });

const notFound = (): SourceError => ({ kind: 'not-found', message: 'Not found.', status: 404 });

function githubHeaders(deps: SourceDeps, accept = 'application/vnd.github+json'): Record<string, string> {
  const h: Record<string, string> = { Accept: accept, 'X-GitHub-Api-Version': '2022-11-28' };
  // The token goes to GitHub only, never to another host, and is never logged or stored.
  if (deps.token !== undefined && deps.token !== '') h.Authorization = `Bearer ${deps.token}`;
  return h;
}

function isRateLimited(response: Response): boolean {
  if (response.status === 429) return true;
  if (response.status !== 403) return false;
  return response.headers.get('x-ratelimit-remaining') === '0' || response.headers.get('retry-after') !== null;
}

/** Plain message with the retry time, from `retry-after` (seconds) or `x-ratelimit-reset` (epoch seconds). */
function rateLimitError(response: Response, deps: SourceDeps): SourceError {
  const retryAfter = response.headers.get('retry-after');
  const reset = response.headers.get('x-ratelimit-reset');
  let resetMs: number | null = null;
  if (retryAfter !== null && Number.isFinite(Number(retryAfter))) resetMs = deps.now.getTime() + Number(retryAfter) * 1000;
  else if (reset !== null && Number.isFinite(Number(reset))) resetMs = Number(reset) * 1000;
  if (resetMs === null) {
    return { kind: 'rate-limited', status: response.status, message: 'GitHub rate limit reached. Try again in a few minutes.' };
  }
  const minutes = Math.max(1, Math.ceil((resetMs - deps.now.getTime()) / MINUTE_MS));
  return {
    kind: 'rate-limited',
    status: response.status,
    resetAt: new Date(resetMs).toISOString(),
    message: `GitHub rate limit reached. Try again in about ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`,
  };
}

/** Maps a GitHub response to a typed error, or null when it is a success. */
function failureOf(response: Response, deps: SourceDeps): SourceError | null {
  if (response.status === 404) return notFound();
  if (isRateLimited(response)) return rateLimitError(response, deps);
  if (!response.ok) {
    const r = statusError(response);
    return r.ok ? null : r.error;
  }
  return null;
}

async function getJson<S extends z.ZodType>(path: string, schema: S, deps: SourceDeps): Promise<Result<z.infer<S>, SourceError>> {
  const res = await request(`${API}${path}`, deps, { headers: githubHeaders(deps) });
  if (!res.ok) return res;
  const failure = failureOf(res.value, deps);
  if (failure !== null) return { ok: false, error: failure };
  return readJson(res.value, schema);
}

/** After the repository itself was found, a 404 from a sub-resource is a GitHub fault, not a missing repository. */
function demote<T>(result: Result<T, SourceError>): Result<T, SourceError> {
  if (result.ok || result.error.kind !== 'not-found') return result;
  return { ok: false, error: { kind: 'http', status: 404, message: 'GitHub could not find a part of the repository.' } };
}

/** Text of a file at a commit, or null when it does not exist. Large files fall back to the raw media type. */
async function getFileText(base: string, path: string, sha: string, deps: SourceDeps): Promise<Result<string | null, SourceError>> {
  const url = `${API}${base}/contents/${path}?ref=${encodeURIComponent(sha)}`;
  const res = await request(url, deps, { headers: githubHeaders(deps) });
  if (!res.ok) return res;
  const failure = failureOf(res.value, deps);
  if (failure !== null) return failure.kind === 'not-found' ? { ok: true, value: null } : { ok: false, error: failure };
  const body = await readJson(res.value, z.unknown());
  if (!body.ok) return body;
  const parsed = ContentsResponse.safeParse(body.value);
  // A directory (array response) or a submodule is not a file.
  if (!parsed.success || parsed.data.type !== 'file') return { ok: true, value: null };
  if (parsed.data.encoding === 'base64' && parsed.data.content !== undefined && parsed.data.content !== '') {
    try {
      const bytes = Uint8Array.from(atob(parsed.data.content.replace(/\s/g, '')), (c) => c.charCodeAt(0));
      return { ok: true, value: new TextDecoder().decode(bytes) };
    } catch {
      return { ok: false, error: { kind: 'invalid', message: 'The response had an unexpected shape.' } };
    }
  }
  const raw = await request(url, deps, { headers: githubHeaders(deps, 'application/vnd.github.raw+json') });
  if (!raw.ok) return raw;
  const rawFailure = failureOf(raw.value, deps);
  if (rawFailure !== null) return { ok: false, error: rawFailure };
  try {
    return { ok: true, value: await raw.value.text() };
  } catch {
    return { ok: false, error: { kind: 'network', message: 'The request failed.' } };
  }
}

function parsePackageJson(text: string): PackageJson | null {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof json !== 'object' || json === null || Array.isArray(json)) return null;
  const obj = json as Record<string, unknown>;
  const strings = (value: unknown): Record<string, string> => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter((e): e is [string, string] => typeof e[1] === 'string'));
  };
  const engines = typeof obj.engines === 'object' && obj.engines !== null && !Array.isArray(obj.engines) ? (obj.engines as Record<string, unknown>) : {};
  const candidate: PackageJson = {
    dependencies: strings(obj.dependencies),
    devDependencies: strings(obj.devDependencies),
    scripts: strings(obj.scripts),
  };
  if (typeof obj.name === 'string') candidate.name = obj.name;
  if (typeof engines.node === 'string') candidate.engines = { node: engines.node };
  const checked = PackageJsonSchema.safeParse(candidate);
  return checked.success ? checked.data : null;
}

function licenseOf(license: z.infer<typeof RepoResponse>['license']): string | null {
  if (license === null || license === undefined) return null;
  if (license.spdx_id !== null && license.spdx_id !== undefined && license.spdx_id !== 'NOASSERTION') return license.spdx_id;
  return license.name ?? null;
}

/**
 * Root yarn.lock when the root has one, else root package-lock.json; none for pnpm. A truncated tree may hide the file,
 * so both names are tried (a 404 means absent). A failed read is `unknown`, never an error (Requirement 2.13).
 */
async function fetchLockfile(base: string, sha: string, tree: { paths: string[]; truncated: boolean }, deps: SourceDeps): Promise<LockfileText> {
  const manager = detectPackageManager(tree.paths);
  if (!tree.truncated && manager === 'pnpm') return null;
  const candidates: LockfileName[] = tree.truncated
    ? ['yarn.lock', 'package-lock.json']
    : manager === 'yarn'
      ? ['yarn.lock']
      : tree.paths.includes('package-lock.json')
        ? ['package-lock.json']
        : [];
  for (const file of candidates) {
    const res = await getFileText(base, file, sha, deps);
    if (!res.ok) return { unknown: true };
    if (res.value === null) continue;
    return res.value.length > MAX_LOCKFILE_CHARS ? { unknown: true } : { file, text: res.value };
  }
  return null;
}

const fail = (error: GithubError): Result<never, GithubError> => ({ ok: false, error });

/** Everything Requirement 2.1 asks of GitHub, for one repository, pinned to the last commit. */
export async function fetchGithub(
  ref: RepoRef,
  deps: SourceDeps,
  options: { expectedPackageName?: string } = {},
): Promise<Result<GithubFacts, GithubError>> {
  const base = `/repos/${encodeURIComponent(ref.owner)}/${encodeURIComponent(ref.repo)}`;

  const repoRes = await getJson(base, RepoResponse, deps);
  if (!repoRes.ok) return repoRes;
  const r = repoRes.value;
  if (r.private === true) return fail(notFound());
  const repo: RepoFacts = {
    owner: r.owner.login,
    name: r.name,
    defaultBranch: r.default_branch,
    archived: r.archived,
    stars: r.stargazers_count,
    forks: r.forks_count,
    openIssues: r.open_issues_count,
    license: licenseOf(r.license),
    htmlUrl: r.html_url,
  };

  const commitsPath = `${base}/commits?sha=${encodeURIComponent(r.default_branch)}&per_page=1`;
  const commitsRes = await request(`${API}${commitsPath}`, deps, { headers: githubHeaders(deps) });
  if (!commitsRes.ok) return commitsRes;
  // 409 "Git Repository is empty." is how GitHub reports a repository without commits.
  if (commitsRes.value.status === 409) return fail({ kind: 'empty-repository', status: 409, message: 'The repository has no commits.' });
  const commitsFailure = failureOf(commitsRes.value, deps);
  if (commitsFailure !== null) return demote({ ok: false, error: commitsFailure });
  const commits = await readJson(commitsRes.value, CommitsResponse);
  if (!commits.ok) return commits;
  const head = commits.value[0];
  if (head === undefined) return fail({ kind: 'empty-repository', message: 'The repository has no commits.' });
  const date = head.commit.committer?.date ?? head.commit.author?.date;
  if (date === undefined || Number.isNaN(Date.parse(date))) return fail({ kind: 'invalid', message: 'The response had an unexpected shape.' });
  const lastCommit = { sha: head.sha, date: new Date(date).toISOString(), url: head.html_url };

  // Pinning both reads to the commit SHA keeps tree and package.json consistent with the time of death.
  const [treeRes, pkgRes] = await Promise.all([
    getJson(`${base}/git/trees/${encodeURIComponent(head.sha)}?recursive=1`, TreeResponse, deps).then(demote),
    getFileText(base, 'package.json', head.sha, deps),
  ]);
  if (!treeRes.ok) return treeRes;
  if (!pkgRes.ok) return pkgRes;
  if (pkgRes.value === null) return fail({ kind: 'no-package-json', message: 'No package.json at the repository root.' });
  const packageJson = parsePackageJson(pkgRes.value);
  if (packageJson === null) return fail({ kind: 'invalid-package-json', message: 'package.json is not valid JSON.' });
  // For npm input only: a monorepo root that omits `repository.directory` must not be examined as the package.
  if (options.expectedPackageName !== undefined && packageJson.name !== options.expectedPackageName) {
    return fail({ kind: 'root-mismatch', message: 'The root package.json does not name the requested package.' });
  }

  const tree = { paths: treeRes.value.tree.filter((e) => e.type === 'blob').map((e) => e.path), truncated: treeRes.value.truncated };
  // On a truncated tree the root listing may be incomplete, so ask for the files directly (a 404 means absent).
  const has = (file: string): boolean => tree.truncated || tree.paths.includes(file);
  const [nvmrcRes, travisRes, lockfile] = await Promise.all([
    has('.nvmrc') ? getFileText(base, '.nvmrc', head.sha, deps) : Promise.resolve({ ok: true as const, value: null }),
    has('.travis.yml') ? getFileText(base, '.travis.yml', head.sha, deps) : Promise.resolve({ ok: true as const, value: null }),
    fetchLockfile(base, head.sha, tree, deps),
  ]);
  // Optional files: a failed read means "not known to exist", not a failed autopsy.
  const nvmrc = nvmrcRes.ok ? nvmrcRes.value : null;
  const travisNodeVersions = travisRes.ok && travisRes.value !== null ? parseTravisNodeVersions(travisRes.value) : [];

  return { ok: true, value: { repo, lastCommit, tree, packageJson, nvmrc, travisNodeVersions, lockfile } };
}
