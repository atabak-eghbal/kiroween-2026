import { resolveAtDeath, registryTarget } from '../core/era.js';
import { MAX_DEPENDENCIES, declaredDependencies } from '../core/diagnose.js';
import { parseLockfile } from '../core/lockfile.js';
import { EvidenceSchema } from '../core/types.js';
import type { Advisory, Evidence, RepoRef, Result } from '../core/types.js';
import { fetchNodeCycles } from './endoflife.js';
import { fetchGithub } from './github.js';
import type { GithubError } from './github.js';
import type { SourceDeps } from './http.js';
import { fetchPackageFacts } from './npm.js';
import { fetchAdvisories, queryVulnerabilityIds } from './osv.js';
import { MAX_IN_FLIGHT, mapPool } from './pool.js';

/** Overall collection budget (Requirement 2.8). */
export const COLLECTION_BUDGET_MS = 40_000;

export type CollectErrorCode =
  | 'not_found'
  | 'no_package_json'
  | 'invalid_package_json'
  | 'no_commits'
  | 'rate_limited'
  | 'github_unavailable';

export type CollectError = { code: CollectErrorCode; message: string; status: 404 | 422 | 503 };

export type CollectDeps = Omit<SourceDeps, 'signal'> & { budgetMs?: number };

/** The plain sentences of the spec (Requirements 2.6, 2.7, 2.10, 2.11, 2.12). */
export const MESSAGES = {
  not_found: 'This repository is private or does not exist.',
  no_package_json: 'Séance only examines npm projects for now: no package.json at the repository root.',
  invalid_package_json: 'package.json at the repository root is not valid JSON.',
  no_commits: 'This repository has no commits, so there is no time of death.',
  github_unavailable: 'GitHub did not respond. Try again in a minute.',
} as const;

function githubFailure(error: GithubError): CollectError {
  switch (error.kind) {
    case 'not-found':
      return { code: 'not_found', message: MESSAGES.not_found, status: 404 };
    case 'no-package-json':
      return { code: 'no_package_json', message: MESSAGES.no_package_json, status: 422 };
    case 'invalid-package-json':
      return { code: 'invalid_package_json', message: MESSAGES.invalid_package_json, status: 422 };
    case 'empty-repository':
      return { code: 'no_commits', message: MESSAGES.no_commits, status: 422 };
    case 'rate-limited':
      return { code: 'rate_limited', message: error.message, status: 503 };
    default:
      return { code: 'github_unavailable', message: MESSAGES.github_unavailable, status: 503 };
  }
}

/**
 * Gathers all evidence for one repository. GitHub failures end the autopsy with a typed error; npm, OSV.dev and
 * endoflife.date failures, and an exhausted budget, only mark that part `unknown` (Requirement 2.8).
 */
export async function collect(ref: RepoRef, options: CollectDeps): Promise<Result<Evidence, CollectError>> {
  const budget = AbortSignal.timeout(options.budgetMs ?? COLLECTION_BUDGET_MS);
  const deps: SourceDeps = { fetch: options.fetch, now: options.now, signal: budget };
  if (options.token !== undefined) deps.token = options.token;
  const expired = (): boolean => budget.aborted;

  const github = await fetchGithub(ref, deps);
  if (!github.ok) return { ok: false, error: githubFailure(github.error) };
  const facts = github.value;

  // endoflife.date does not depend on anything else, so it runs while the registry is queried.
  const cyclesPromise = fetchNodeCycles(deps);

  const declared = declaredDependencies(facts.packageJson).slice(0, MAX_DEPENDENCIES);
  const names = [
    ...new Set(
      declared.flatMap((d) => {
        const target = registryTarget(d.name, d.range);
        return target.kind === 'registry' ? [target.name] : [];
      }),
    ),
  ].sort();

  // Only direct dependencies are read from the lockfile; the evidence keeps just their locked versions.
  let lockfile: Evidence['lockfile'];
  if (facts.lockfile !== null) {
    const parsed = 'text' in facts.lockfile ? parseLockfile(facts.lockfile.file, facts.lockfile.text, declared) : null;
    lockfile = parsed === null || !('text' in facts.lockfile) ? { unknown: true } : { file: facts.lockfile.file, versions: parsed };
  }

  const fetched = await mapPool(names, MAX_IN_FLIGHT, (name) => fetchPackageFacts(name, deps), expired);
  const packages: Evidence['packages'] = {};
  names.forEach((name, i) => {
    const result = fetched[i];
    packages[name] = result === undefined || !result.ok ? { unknown: true } : result.value;
  });

  // OSV is asked about the era-resolved versions, so resolution happens here with the same core function.
  const queries = new Map<string, { name: string; version: string }>();
  for (const dep of declared) {
    const target = registryTarget(dep.name, dep.range);
    if (target.kind !== 'registry') continue;
    const lookup = packages[target.name] ?? { unknown: true as const };
    const resolved = resolveAtDeath(dep, lookup, facts.lastCommit.date, lockfile !== undefined && 'versions' in lockfile ? lockfile.versions[dep.name] : undefined);
    if (resolved.status === 'resolved' && resolved.version !== undefined) {
      queries.set(`${target.name}@${resolved.version}`, { name: target.name, version: resolved.version });
    }
  }
  const vulns = await collectVulns([...queries.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)), deps);

  const cycles = await cyclesPromise;

  const evidence = {
    schemaVersion: 1,
    fetchedAt: options.now.toISOString(),
    repo: facts.repo,
    lastCommit: facts.lastCommit,
    tree: facts.tree,
    packageJson: facts.packageJson,
    nvmrc: facts.nvmrc,
    travisNodeVersions: facts.travisNodeVersions,
    packages,
    vulns,
    nodeCycles: cycles.ok ? cycles.value : { unknown: true },
    ...(lockfile === undefined ? {} : { lockfile }),
  };
  const checked = EvidenceSchema.safeParse(evidence);
  // GitHub data that cannot form a valid snapshot is treated like an unusable GitHub response.
  if (!checked.success) return { ok: false, error: githubFailure({ kind: 'invalid', message: 'Invalid evidence.' }) };
  return { ok: true, value: checked.data };
}

async function collectVulns(entries: [string, { name: string; version: string }][], deps: SourceDeps): Promise<Evidence['vulns']> {
  if (entries.length === 0) return {};
  const idLists = await queryVulnerabilityIds(
    entries.map(([, q]) => q),
    deps,
  );
  if (!idLists.ok) return { unknown: true };
  const advisories = await fetchAdvisories(idLists.value.flat(), deps);
  const vulns: Record<string, Advisory[]> = {};
  entries.forEach(([key], i) => {
    const list = (idLists.value[i] ?? []).flatMap((id) => {
      const advisory = advisories.get(id);
      return advisory === undefined || advisory === null ? [] : [advisory];
    });
    if (list.length > 0) vulns[key] = list;
  });
  return vulns;
}

