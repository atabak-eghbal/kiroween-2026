import { describe, expect, it } from 'vitest';
import { diagnose } from './diagnose.js';
import { baseEvidence, facts, NOW } from './test-evidence.js';
import { AutopsySchema, EvidenceSchema } from './types.js';

const T = '2018-06-01T00:00:00.000Z';

// Hand-written example 1: a long-abandoned Travis-era library with several problems.
const ruinedEvidence = () =>
  baseEvidence({
    lastCommit: { sha: 'abc123', date: '2018-09-15T08:00:00.000Z', url: 'https://github.com/octo/old-lib/commit/abc123' },
    tree: { paths: ['package.json', '.travis.yml'], truncated: false },
    packageJson: {
      name: 'old-lib',
      engines: { node: '>=0.10' },
      dependencies: { request: '^2.88.0', gone: '^1.0.0', 'left-pad': '^1.0.0', 'git-dep': 'github:a/b' },
      devDependencies: { mocha: '^5.0.0' },
    },
    packages: {
      request: facts({ '2.88.0': { published: T, deprecated: 'request has been deprecated' }, '2.89.0': '2019-01-01T00:00:00.000Z' }, '2.89.0'),
      gone: { missing: true },
      'left-pad': facts({ '1.0.0': T, '1.3.0': '2019-01-01T00:00:00.000Z' }, '1.3.0'),
      mocha: facts({ '5.2.0': T, '10.0.0': '2022-01-01T00:00:00.000Z' }, '10.0.0'),
    },
    vulns: { 'request@2.88.0': [{ id: 'GHSA-p8p7-x288-28g6', severity: 'moderate', summary: 'SSRF', url: 'https://osv.dev/vulnerability/GHSA-p8p7-x288-28g6' }] },
    nodeCycles: [{ cycle: '0.10', eol: '2016-10-31', released: '2013-03-11' }],
  });

describe('diagnose', () => {
  it('scores a ruined repository: findings ordered, deductions exact', () => {
    const a = diagnose(ruinedEvidence(), NOW);
    expect(a.timeOfDeath).toBe('2018-09-15T08:00:00.000Z');
    expect(a.ageDays).toBe(2815);
    expect(a.agePenalty).toBe(15); // 7 full years, capped
    expect(a.findings.map((f) => `${f.severity}:${f.id}:${f.deduction}`)).toEqual([
      'critical:missing-dependency:gone:20',
      'major:deprecated-dependency:request:8',
      'major:majors-behind:mocha:8',
      'major:runtime-eol:repo:8',
      'major:vulnerable-dependency:request:8',
      'minor:dead-ci:repo:3',
      'minor:no-lockfile:repo:3',
      'minor:no-tests:repo:3',
    ]);
    expect(a.score).toBe(100 - 61 - 15);
    expect(a.verdict).toBe('Long dead');
    expect(a.dependencies.map((d) => `${d.name}:${d.status}`)).toEqual([
      'git-dep:unresolved',
      'gone:missing',
      'left-pad:resolved',
      'request:resolved',
      'mocha:resolved',
    ]);
    expect(a.truncated).toBeNull();
    expect(a.unknownSections).toEqual([]);
    expect(AutopsySchema.safeParse(a).success).toBe(true);
  });

  // Hand-written example 2: a recently abandoned, tidy repository.
  it('scores a recently abandoned, tidy repository as Sleeping', () => {
    const a = diagnose(
      baseEvidence({
        lastCommit: { sha: 'f00', date: '2026-01-10T00:00:00.000Z', url: 'https://github.com/octo/old-lib/commit/f00' },
        packageJson: { name: 'old-lib', scripts: { test: 'vitest' }, dependencies: { zod: '^4.0.0' }, devDependencies: {} },
        packages: { zod: facts({ '4.0.0': '2025-07-01T00:00:00.000Z' }, '4.0.0') },
      }),
      NOW,
    );
    expect(a).toMatchObject({ findings: [], agePenalty: 0, score: 100, verdict: 'Sleeping' });
  });

  it('marks unknown sections and never reports unknown dependencies as missing', () => {
    const e = baseEvidence({
      tree: { paths: ['.travis.yml'], truncated: true },
      packageJson: { name: 'x', scripts: { test: 'jest' }, dependencies: { a: '^1.0.0' }, devDependencies: {} },
      packages: {},
      vulns: { unknown: true },
      nodeCycles: { unknown: true },
    });
    const a = diagnose(e, NOW);
    expect(a.unknownSections).toEqual(['packages', 'vulns', 'nodeCycles', 'tree']);
    expect(a.findings).toEqual([]); // truncated tree suppresses dead-ci and no-lockfile
    expect(a.dependencies[0]?.status).toBe('unknown');
  });

  it('counts a name declared in both groups once, as production', () => {
    const e = baseEvidence({ packageJson: { name: 'x', scripts: { test: 'jest' }, dependencies: { a: '^1.0.0' }, devDependencies: { a: '^2.0.0', b: '^1.0.0' } } });
    expect(diagnose(e, NOW).dependencies.map((d) => `${d.name}:${d.kind}:${d.range}`)).toEqual(['a:prod:^1.0.0', 'b:dev:^1.0.0']);
  });

  it('resolves npm: aliases against the aliased package', () => {
    const e = baseEvidence({
      packageJson: { name: 'x', scripts: { test: 'jest' }, dependencies: { mine: 'npm:real@^1.0.0' }, devDependencies: {} },
      packages: { real: facts({ '1.2.0': T }, '1.2.0') },
    });
    expect(diagnose(e, NOW).dependencies[0]).toMatchObject({ name: 'mine', status: 'resolved', version: '1.2.0', reason: 'alias of real' });
  });

  it('never reports a negative age when now precedes the last commit', () => {
    expect(diagnose(baseEvidence(), new Date('2010-01-01T00:00:00Z')).ageDays).toBe(0);
  });

  it('accepts the base evidence through the schema', () => {
    expect(EvidenceSchema.safeParse(baseEvidence()).success).toBe(true);
  });
});
