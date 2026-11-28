import { resolveAtDeath, registryTarget } from './era.js';
import { lockedVersionsOf } from './locked.js';
import { detect as deadCi } from './findings/dead-ci.js';
import { detect as deprecatedDependency } from './findings/deprecated-dependency.js';
import { detect as majorsBehind } from './findings/majors-behind.js';
import { detect as missingDependency } from './findings/missing-dependency.js';
import { detect as noLockfile } from './findings/no-lockfile.js';
import { detect as obsoleteNodeFloor } from './findings/obsolete-node-floor.js';
import { detect as noTests } from './findings/no-tests.js';
import { detect as runtimeEol } from './findings/runtime-eol.js';
import { detect as vulnerableDependency } from './findings/vulnerable-dependency.js';
import { detectPackageManager } from './package-manager.js';
import { scoreFindings } from './score.js';
import { ENGINE_VERSION } from './version.js';
import { COMMIT_SHA } from './types.js';
import type { Autopsy, DetectContext, Evidence, Finding, PackageJson, ResolvedDep, UnknownSection } from './types.js';

export const MAX_DEPENDENCIES = 150;
const DAY_MS = 86_400_000;
const SEVERITY_RANK = { critical: 0, major: 1, minor: 2 } as const;

const DETECTORS: ((evidence: Evidence, ctx: DetectContext) => Finding[])[] = [
  runtimeEol,
  obsoleteNodeFloor,
  deprecatedDependency,
  missingDependency,
  majorsBehind,
  vulnerableDependency,
  deadCi,
  noLockfile,
  noTests,
];

// Plain code-unit order, independent of locale (Requirement 4.10).
const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

function compareFindings(a: Finding, b: Finding): number {
  return (
    SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
    compare(a.kind, b.kind) ||
    compare(a.package ?? '', b.package ?? '')
  );
}

/** Production dependencies first, each group sorted by name; a name in both groups counts once, as production. */
export function declaredDependencies(packageJson: PackageJson): { name: string; range: string; kind: 'prod' | 'dev' }[] {
  const { dependencies, devDependencies } = packageJson;
  const prod = Object.keys(dependencies).sort(compare).map((name) => ({ name, range: dependencies[name] as string, kind: 'prod' as const }));
  const dev = Object.keys(devDependencies)
    .filter((name) => !Object.hasOwn(dependencies, name))
    .sort(compare)
    .map((name) => ({ name, range: devDependencies[name] as string, kind: 'dev' as const }));
  return [...prod, ...dev];
}

/** Pure: the same evidence and `now` always give the same autopsy. */
export function diagnose(evidence: Evidence, now: Date): Autopsy {
  const timeOfDeath = evidence.lastCommit.date;
  const declared = declaredDependencies(evidence.packageJson);
  const analyzed = declared.slice(0, MAX_DEPENDENCIES);

  const locked = lockedVersionsOf(evidence);
  const dependencies: ResolvedDep[] = analyzed.map((dep) => {
    const target = registryTarget(dep.name, dep.range);
    // A registry package that was never fetched (collection budget ran out) is unknown, not missing.
    const facts = target.kind === 'registry' ? (evidence.packages[target.name] ?? { unknown: true as const }) : { unknown: true as const };
    return resolveAtDeath(dep, facts, timeOfDeath, locked[dep.name]);
  });

  const ctx: DetectContext = { now, timeOfDeath, dependencies };
  const found = DETECTORS.flatMap((detect) => detect(evidence, ctx)).sort(compareFindings);

  const ageDays = Math.max(0, Math.floor((now.getTime() - Date.parse(timeOfDeath)) / DAY_MS));
  const scored = scoreFindings(found, ageDays);

  const unknownSections: UnknownSection[] = [];
  if (dependencies.some((d) => d.status === 'unknown')) unknownSections.push('packages');
  if ('unknown' in evidence.vulns) unknownSections.push('vulns');
  if ('unknown' in evidence.nodeCycles) unknownSections.push('nodeCycles');
  if (evidence.tree.truncated) unknownSections.push('tree');

  return {
    engineVersion: ENGINE_VERSION,
    repo: evidence.repo,
    timeOfDeath,
    ageDays,
    dependencies,
    truncated: declared.length > MAX_DEPENDENCIES ? { skipped: declared.length - MAX_DEPENDENCIES } : null,
    findings: scored.findings,
    agePenalty: scored.agePenalty,
    score: scored.score,
    verdict: scored.verdict,
    unknownSections,
    packageManager: detectPackageManager(evidence.tree.paths),
    ...(COMMIT_SHA.test(evidence.lastCommit.sha) ? { commit: { sha: evidence.lastCommit.sha, url: evidence.lastCommit.url } } : {}),
    fetchedAt: evidence.fetchedAt,
  };
}
