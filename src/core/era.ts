import * as semver from 'semver';
import type { PackageFacts, ResolvedDep } from './types.js';

export type DepInput = { name: string; range: string; kind: ResolvedDep['kind'] };
export type PackageLookup = PackageFacts | { missing: true } | { unknown: true };

export type RegistryTarget =
  | { kind: 'registry'; name: string; range: string; aliasOf?: string }
  | { kind: 'unresolved'; reason: string };

const NON_REGISTRY_PREFIXES: [RegExp, string][] = [
  [/^(?:git\+|git:\/\/|git@|github:|gitlab:|bitbucket:|gist:)/i, 'git specifier'],
  [/^https?:\/\//i, 'tarball URL specifier'],
  [/^file:/i, 'file: specifier'],
  [/^link:/i, 'link: specifier'],
  [/^workspace:/i, 'workspace: specifier'],
  [/^portal:/i, 'portal: specifier'],
  [/^(?:\.{1,2}\/|\/|~\/)/, 'local path specifier'],
  // GitHub shorthand `user/repo#ref`; scoped package names never appear in the range position.
  [/^[\w.-]+\/[\w.-]+(?:#.*)?$/, 'git specifier (GitHub shorthand)'],
];

/**
 * Decides which registry package and range a declared specifier refers to, or why it cannot be
 * resolved from the registry. `*`, `latest` and empty ranges become `*` (Requirement 3.3).
 */
export function registryTarget(name: string, specifier: string): RegistryTarget {
  const spec = specifier.trim();
  for (const [pattern, label] of NON_REGISTRY_PREFIXES) {
    if (pattern.test(spec)) {
      return { kind: 'unresolved', reason: `${label}: not looked up in the npm registry` };
    }
  }
  if (spec.toLowerCase().startsWith('npm:')) {
    const target = spec.slice(4);
    const at = target.lastIndexOf('@');
    const aliasName = at > 0 ? target.slice(0, at) : target;
    const aliasRange = at > 0 ? target.slice(at + 1) : '';
    if (aliasName === '') {
      return { kind: 'unresolved', reason: 'npm: alias without a package name' };
    }
    return { kind: 'registry', name: aliasName, range: normalizeRange(aliasRange), aliasOf: aliasName };
  }
  return { kind: 'registry', name, range: normalizeRange(spec) };
}

function normalizeRange(range: string): string {
  const r = range.trim();
  return r === '' || r.toLowerCase() === 'latest' || r === '*' ? '*' : r;
}

// Prereleases are only considered when the author asked for one somewhere in the range. semver desugars
// `6.x` and `^6.0.0` to `<7.0.0-0`; that `-0` upper bound is an artifact, not a request for prereleases.
function rangeHasPrerelease(range: semver.Range): boolean {
  return range.set.some((comparators) =>
    comparators.some(
      (c) =>
        c.semver instanceof semver.SemVer &&
        c.semver.prerelease.length > 0 &&
        !(c.operator === '<' && c.semver.prerelease.length === 1 && c.semver.prerelease[0] === 0),
    ),
  );
}

/**
 * Resolves a dependency to the highest satisfying version published on or before `deathDate`
 * (ISO 8601). If none was, falls back to the lowest satisfying version and flags it.
 * `facts` is the registry entry for the package named by `registryTarget` (the aliased package
 * for `npm:` specifiers). `locked` is the version the repository's lockfile pins for this direct dependency; when it is
 * a valid version and the package resolves from the registry it replaces the estimate (Requirement 3.6).
 */
export function resolveAtDeath(dep: DepInput, facts: PackageLookup, deathDate: string, locked?: string): ResolvedDep {
  const base = { name: dep.name, range: dep.range, kind: dep.kind };
  const target = registryTarget(dep.name, dep.range);
  if (target.kind === 'unresolved') {
    return { ...base, status: 'unresolved', reason: target.reason };
  }
  if ('missing' in facts) {
    return { ...base, status: 'missing', reason: 'The package is not in the npm registry.' };
  }
  if ('unknown' in facts) {
    return { ...base, status: 'unknown', reason: 'Registry data could not be fetched.' };
  }

  if (locked !== undefined && semver.valid(locked) !== null) {
    const published = Date.parse(facts.versions[locked]?.published ?? '');
    const alias = target.aliasOf === undefined ? {} : { reason: `alias of ${target.aliasOf}` };
    return {
      ...base,
      status: 'resolved',
      version: locked,
      publishedAfterDeath: published > Date.parse(deathDate),
      versionSource: 'locked',
      ...alias,
    };
  }

  let parsed: semver.Range;
  try {
    parsed = new semver.Range(target.range);
  } catch {
    return { ...base, status: 'unresolved', reason: `"${dep.range}" is not a valid semver range or is a dist-tag.` };
  }
  const includePrerelease = rangeHasPrerelease(parsed);
  const deathMs = Date.parse(deathDate);

  const all = Object.keys(facts.versions).filter((v) => semver.valid(v) !== null);
  const beforeDeath = all.filter((v) => {
    const published = Date.parse(facts.versions[v]?.published ?? '');
    return published <= deathMs; // NaN compares false, so undated versions count as after death
  });

  const alias = target.aliasOf === undefined ? {} : { reason: `alias of ${target.aliasOf}` };
  const best = semver.maxSatisfying(beforeDeath, parsed, { includePrerelease });
  if (best !== null) {
    return { ...base, status: 'resolved', version: best, publishedAfterDeath: false, versionSource: 'estimated', ...alias };
  }
  const fallback = semver.minSatisfying(all, parsed, { includePrerelease });
  if (fallback !== null) {
    return { ...base, status: 'resolved', version: fallback, publishedAfterDeath: true, versionSource: 'estimated', ...alias };
  }
  return { ...base, status: 'unresolved', reason: `No published version satisfies "${dep.range}".` };
}
