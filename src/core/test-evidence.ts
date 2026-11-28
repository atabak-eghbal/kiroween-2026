import type { DetectContext, Evidence, PackageFacts, ResolvedDep } from './types.js';

export const NOW = new Date('2026-06-01T00:00:00.000Z');

/** A healthy snapshot: no detector fires on it. Tests override the one thing they exercise. */
export function baseEvidence(overrides: Partial<Evidence> = {}): Evidence {
  return {
    schemaVersion: 1,
    fetchedAt: '2026-05-31T12:00:00.000Z',
    repo: {
      owner: 'octo',
      name: 'old-lib',
      defaultBranch: 'main',
      archived: false,
      stars: 10,
      forks: 1,
      openIssues: 2,
      license: 'MIT',
      htmlUrl: 'https://github.com/octo/old-lib',
    },
    lastCommit: { sha: 'abc123', date: '2019-03-01T10:00:00.000Z', url: 'https://github.com/octo/old-lib/commit/abc123' },
    tree: { paths: ['package.json', 'package-lock.json', '.github/workflows/ci.yml'], truncated: false },
    packageJson: { name: 'old-lib', scripts: { test: 'jest' }, dependencies: {}, devDependencies: {} },
    nvmrc: null,
    travisNodeVersions: [],
    packages: {},
    vulns: {},
    nodeCycles: [],
    ...overrides,
  };
}

export function facts(versions: Record<string, string | { published: string; deprecated?: string }>, latest: string): PackageFacts {
  return {
    versions: Object.fromEntries(
      Object.entries(versions).map(([v, p]) => [v, typeof p === 'string' ? { published: p } : p]),
    ),
    latest,
  };
}

export function ctxFor(dependencies: ResolvedDep[] = [], timeOfDeath = '2019-03-01T10:00:00.000Z'): DetectContext {
  return { now: NOW, timeOfDeath, dependencies };
}

export function resolved(name: string, version: string, range = `^${version}`, kind: 'prod' | 'dev' = 'prod'): ResolvedDep {
  return { name, range, kind, status: 'resolved', version, publishedAfterDeath: false };
}
