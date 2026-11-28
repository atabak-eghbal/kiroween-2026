import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { diagnose } from './diagnose.js';
import { registryTarget, resolveAtDeath } from './era.js';
import { lockedVersionsOf } from './locked.js';
import { evidenceArb } from './test-arbitraries.js';
import { NOW, baseEvidence, facts } from './test-evidence.js';

describe('locked versions', () => {
  // Property 13, validates 3.6, 3.7
  it('win over the estimate; every other resolved dependency keeps the estimate and says so', () => {
    fc.assert(
      fc.property(evidenceArb, (evidence) => {
        const autopsy = diagnose(evidence, NOW);
        const locked = lockedVersionsOf(evidence);
        for (const dep of autopsy.dependencies) {
          if (dep.status !== 'resolved') {
            expect(dep.versionSource).toBeUndefined();
            continue;
          }
          const lock = locked[dep.name];
          if (lock !== undefined) {
            expect(dep.version).toBe(lock);
            expect(dep.versionSource).toBe('locked');
          } else {
            const target = registryTarget(dep.name, dep.range);
            const entry = target.kind === 'registry' ? evidence.packages[target.name] : undefined;
            const estimate = resolveAtDeath(dep, entry ?? { unknown: true }, autopsy.timeOfDeath);
            expect(dep.version).toBe(estimate.version);
            expect(dep.versionSource).toBe('estimated');
          }
        }
        // A lock entry for a dependency whose registry data exists always yields a resolved dependency.
        for (const dep of autopsy.dependencies) {
          const target = registryTarget(dep.name, dep.range);
          const entry = target.kind === 'registry' ? evidence.packages[target.name] : undefined;
          if (locked[dep.name] !== undefined && entry !== undefined && 'versions' in entry) expect(dep.status).toBe('resolved');
        }
      }),
      { numRuns: 200 },
    );
  });
});

describe('diagnose with a lockfile', () => {
  const T = '2019-01-01T00:00:00.000Z';
  const evidence = (lockfile?: { file: 'yarn.lock' | 'package-lock.json'; versions: Record<string, string> }) =>
    baseEvidence({
      packageJson: { name: 'x', scripts: { test: 'jest' }, dependencies: { p: '^1.0.0', q: '^1.0.0' }, devDependencies: {} },
      packages: {
        p: facts({ '1.0.0': T, '1.5.0': T, '1.9.0': T }, '1.9.0'),
        q: facts({ '1.0.0': T, '1.2.0': T }, '1.2.0'),
      },
      ...(lockfile === undefined ? {} : { lockfile }),
    });

  it('uses the locked version and labels it; unlocked dependencies stay estimated', () => {
    const a = diagnose(evidence({ file: 'yarn.lock', versions: { p: '1.0.0' } }), NOW);
    expect(a.dependencies).toMatchObject([
      { name: 'p', version: '1.0.0', versionSource: 'locked' },
      { name: 'q', version: '1.2.0', versionSource: 'estimated' },
    ]);
  });

  it('estimates everything when the lockfile is absent or unknown', () => {
    for (const lock of [undefined, { unknown: true as const }]) {
      const e = evidence();
      const a = diagnose(lock === undefined ? e : { ...e, lockfile: lock }, NOW);
      expect(a.dependencies.map((d) => [d.version, d.versionSource])).toEqual([['1.9.0', 'estimated'], ['1.2.0', 'estimated']]);
    }
  });

  it('reports the version analyzed with the lockfile as its source', () => {
    const e = evidence({ file: 'yarn.lock', versions: { p: '1.0.0' } });
    const a = diagnose({ ...e, vulns: { 'p@1.0.0': [{ id: 'GHSA-1', severity: 'high', url: 'https://osv.dev/vulnerability/GHSA-1' }] } }, NOW);
    const finding = a.findings.find((f) => f.id === 'vulnerable-dependency:p');
    expect(finding?.evidence.at(-1)).toMatchObject({
      label: 'Version analyzed',
      value: '1.0.0 (locked in yarn.lock)',
      url: 'https://github.com/octo/old-lib/blob/abc123/yarn.lock',
    });
  });

  it('reports the commit when the SHA is valid and omits it otherwise', () => {
    expect(diagnose(evidence(), NOW).commit).toBeUndefined(); // 'abc123' is only 6 characters
    const e = evidence();
    expect(diagnose({ ...e, lastCommit: { ...e.lastCommit, sha: 'abc1234' } }, NOW).commit).toEqual({ sha: 'abc1234', url: e.lastCommit.url });
  });
});
