import fc from 'fast-check';
import * as semver from 'semver';
import { diagnose } from './diagnose.js';
import type { KitOptions } from './kit/types.js';
import { FINDING_KINDS, type Advisory, type Autopsy, type Evidence, type Finding, type NodeCycle, type PackageFacts } from './types.js';

const OWNER_CHARS = [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-'];
const REPO_CHARS = [...OWNER_CHARS, '.', '_'];

export const ownerArb: fc.Arbitrary<string> = fc
  .array(fc.constantFrom(...OWNER_CHARS), { minLength: 1, maxLength: 39 })
  .map((cs) => cs.join(''));

/** Valid repository names: never `.`/`..` and never ending in `.git` (that suffix is stripped by design). */
export const repoNameArb: fc.Arbitrary<string> = fc
  .array(fc.constantFrom(...REPO_CHARS), { minLength: 1, maxLength: 100 })
  .map((cs) => cs.join(''))
  .filter((s) => s !== '.' && s !== '..' && !s.toLowerCase().endsWith('.git'));

const NPM_CHARS = [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-._'];
const npmComponentArb: fc.Arbitrary<string> = fc
  .array(fc.constantFrom(...NPM_CHARS), { minLength: 1, maxLength: 60 })
  .map((cs) => cs.join(''))
  .filter((s) => s !== '.' && s !== '..');

/** Valid npm package names under the input contract: unscoped (no leading `.` or `_`, not reserved) or `@scope/name`. */
export const npmNameArb: fc.Arbitrary<string> = fc.oneof(
  npmComponentArb.filter((s) => !/^[._]/.test(s) && !['node_modules', 'favicon.ico'].includes(s.toLowerCase())),
  fc.tuple(npmComponentArb, npmComponentArb).map(([scope, name]) => `@${scope}/${name}`),
);

export const semverArb: fc.Arbitrary<string> = fc
  .tuple(fc.nat({ max: 6 }), fc.nat({ max: 9 }), fc.nat({ max: 9 }))
  .map(([a, b, c]) => `${a}.${b}.${c}`);

export const prereleaseVersionArb: fc.Arbitrary<string> = fc
  .tuple(semverArb, fc.constantFrom('alpha', 'beta', 'rc'), fc.nat({ max: 5 }))
  .map(([v, tag, n]) => `${v}-${tag}.${n}`);

const simpleRangeArb: fc.Arbitrary<string> = fc.oneof(
  semverArb,
  fc.tuple(fc.constantFrom('^', '~', '>=', '>', '<=', '<', '='), semverArb).map(([op, v]) => `${op}${v}`),
  fc.nat({ max: 6 }).map((a) => `${a}.x`),
  fc.tuple(fc.nat({ max: 6 }), fc.nat({ max: 9 })).map(([a, b]) => `${a}.${b}.x`),
  fc.tuple(semverArb, semverArb).map(([a, b]) => `${a} - ${b}`),
  fc.tuple(semverArb, semverArb).map(([a, b]) => `>=${a} <${b}`),
  fc.constant('*'),
);

/** Valid npm ranges that contain no prerelease tag. */
export const rangeArb: fc.Arbitrary<string> = fc.oneof(
  simpleRangeArb,
  fc.tuple(simpleRangeArb, simpleRangeArb).map(([a, b]) => `${a} || ${b}`),
);

/** Ranges that name a prerelease explicitly. */
export const prereleaseRangeArb: fc.Arbitrary<string> = fc
  .tuple(fc.constantFrom('^', '~', '>=', ''), prereleaseVersionArb)
  .map(([op, v]) => `${op}${v}`);

const MIN_DATE = Date.parse('2012-01-01T00:00:00Z');
const MAX_DATE = Date.parse('2026-01-01T00:00:00Z');

export const isoDateArb: fc.Arbitrary<string> = fc
  .integer({ min: MIN_DATE, max: MAX_DATE })
  .map((ms) => new Date(ms).toISOString());

/** A registry entry: a set of unique versions (some prereleases) with random publish dates. */
export const packageFactsArb: fc.Arbitrary<PackageFacts> = fc
  .uniqueArray(fc.oneof({ weight: 4, arbitrary: semverArb }, { weight: 1, arbitrary: prereleaseVersionArb }), {
    minLength: 1,
    maxLength: 25,
  })
  .chain((versions) =>
    fc.array(isoDateArb, { minLength: versions.length, maxLength: versions.length }).map((dates) => ({
      versions: Object.fromEntries(versions.map((v, i) => [v, { published: dates[i] as string }])),
      latest: versions[0] as string,
    })),
  );

// ---- Evidence snapshots (Properties 5-10) ----

const DEP_POOL = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', '@scope/golf', 'hotel'];
const NON_REGISTRY = ['github:user/repo', 'file:../local', 'workspace:*', 'user/repo#main', 'npm:alpha@^1.0.0'];
const NODE_CYCLES = ['0.10', '0.12', '4', '6', '8', '10', '12', '14', '16', '18', '20', '22'];

const specifierArb: fc.Arbitrary<string> = fc.oneof(
  { weight: 8, arbitrary: rangeArb },
  { weight: 1, arbitrary: fc.constantFrom('latest', '', ...NON_REGISTRY) },
);

const depMapArb: fc.Arbitrary<Record<string, string>> = fc
  .uniqueArray(fc.tuple(fc.constantFrom(...DEP_POOL), specifierArb), { selector: ([n]) => n, maxLength: 6 })
  .map((entries) => Object.fromEntries(entries));

/** Registry entries where some versions (possibly the latest) are deprecated. */
const richPackageFactsArb: fc.Arbitrary<PackageFacts> = fc
  .tuple(packageFactsArb, fc.nat({ max: 255 }), fc.boolean())
  .map(([facts, mask, latestIsMax]) => {
    const names = Object.keys(facts.versions);
    const versions = Object.fromEntries(
      names.map((v, i) => [
        v,
        (mask >> (i % 8)) & 1 && i % 3 === 0
          ? { ...facts.versions[v]!, deprecated: `${v} is deprecated, use something else` }
          : facts.versions[v]!,
      ]),
    );
    const stable = names.filter((v) => semver.prerelease(v) === null);
    const max = stable.length > 0 ? stable.sort(semver.compare).at(-1)! : facts.latest;
    return { versions, latest: latestIsMax ? max : facts.latest };
  });

const packageEntryArb = fc.oneof(
  { weight: 8, arbitrary: richPackageFactsArb },
  { weight: 1, arbitrary: fc.constant({ missing: true as const }) },
  { weight: 1, arbitrary: fc.constant({ unknown: true as const }) },
);

const advisoryArb: fc.Arbitrary<Advisory> = fc
  .tuple(
    fc.nat({ max: 9999 }),
    fc.constantFrom('critical', 'high', 'moderate', 'low', 'unknown' as const),
    fc.option(fc.constant('Prototype pollution'), { nil: undefined }),
  )
  .map(([n, severity, summary]) => ({
    id: `GHSA-${n}`,
    severity,
    ...(summary === undefined ? {} : { summary }),
    url: `https://osv.dev/vulnerability/GHSA-${n}`,
  }));

const nodeCyclesArb: fc.Arbitrary<NodeCycle[] | { unknown: true }> = fc.oneof(
  { weight: 6, arbitrary: fc.constant(NODE_CYCLES).chain((cycles) =>
      fc.array(fc.option(isoDateArb.map((d) => d.slice(0, 10)), { nil: false as const }), { minLength: cycles.length, maxLength: cycles.length }).map(
        (eols) => cycles.map((cycle, i) => ({ cycle, eol: eols[i] as string | false, released: '2010-01-01' })),
      ),
    ) },
  { weight: 1, arbitrary: fc.constant({ unknown: true as const }) },
);

const TREE_FILES = ['.travis.yml', '.github/workflows/ci.yml', 'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'src/index.js', 'README.md'];

/** A full evidence snapshot. Biased so every finding kind appears in a meaningful share of samples. */
export const evidenceArb: fc.Arbitrary<Evidence> = fc
  .tuple(
    fc.tuple(isoDateArb, fc.subarray(TREE_FILES), fc.boolean(), depMapArb, depMapArb),
    fc.tuple(
      fc.option(fc.constantFrom('10', 'v12.4.0', '0.10', 'lts/*', 'node'), { nil: null }),
      fc.array(fc.constantFrom('0.12', '4', '8', 'node', 'stable', '14'), { maxLength: 3 }),
      fc.option(fc.constantFrom('>=0.10', '>=10', '^14.0.0', '*', 'not a range'), { nil: undefined }),
      fc.option(fc.constantFrom('jest', 'echo "Error: no test specified" && exit 1', ''), { nil: undefined }),
    ),
    nodeCyclesArb,
    fc.dictionary(fc.constantFrom(...DEP_POOL), packageEntryArb),
    fc.boolean(),
    fc.nat({ max: 1000 }),
  )
  .chain(([[death, paths, truncated, deps, devDeps], [nvmrc, travis, engine, testScript], nodeCycles, packages, vulnsUnknown, stars]) => {
    const keys = Object.entries(packages).flatMap(([name, entry]) =>
      'versions' in entry ? Object.keys(entry.versions).map((v) => `${name}@${v}`) : [],
    );
    const vulnsArb: fc.Arbitrary<Evidence['vulns']> =
      vulnsUnknown
        ? fc.constant({ unknown: true as const })
        : keys.length === 0
        ? fc.constant({})
        : fc
            .array(fc.tuple(fc.constantFrom(...keys), fc.array(advisoryArb, { minLength: 1, maxLength: 3 })), { maxLength: 8 })
            .map((entries) => Object.fromEntries(entries));
    // Locked versions are picked from the versions the registry knows, so they can hit the OSV data too.
    const declaredNames = [...new Set([...Object.keys(deps), ...Object.keys(devDeps)])];
    const lockArb: fc.Arbitrary<Evidence['lockfile']> = fc.oneof(
      { weight: 3, arbitrary: fc.constant(undefined) },
      { weight: 1, arbitrary: fc.constant({ unknown: true as const }) },
      {
        weight: 4,
        arbitrary: fc
          .tuple(
            fc.constantFrom('package-lock.json' as const, 'yarn.lock' as const),
            fc.array(fc.option(fc.nat({ max: 50 }), { nil: null }), { minLength: declaredNames.length, maxLength: declaredNames.length }),
          )
          .map(([file, picks]) => ({
            file,
            versions: Object.fromEntries(
              declaredNames.flatMap((name, i) => {
                const entry = packages[name];
                const pick = picks[i];
                const versions = entry !== undefined && 'versions' in entry ? Object.keys(entry.versions) : [];
                return pick === null || pick === undefined || versions.length === 0 ? [] : [[name, versions[pick % versions.length] as string]];
              }),
            ),
          })),
      },
    );
    return fc.tuple(vulnsArb, lockArb).map(
      ([vulns, lockfile]): Evidence => ({
        schemaVersion: 1,
        fetchedAt: '2026-01-01T00:00:00.000Z',
        repo: {
          owner: 'octo',
          name: 'dead-repo',
          defaultBranch: 'main',
          archived: false,
          stars,
          forks: 0,
          openIssues: 0,
          license: 'MIT',
          htmlUrl: 'https://github.com/octo/dead-repo',
        },
        lastCommit: { sha: 'abc1234567', date: death, url: 'https://github.com/octo/dead-repo/commit/abc1234567' },
        tree: { paths, truncated },
        packageJson: {
          name: 'dead-repo',
          ...(engine === undefined ? {} : { engines: { node: engine } }),
          ...(testScript === undefined ? {} : { scripts: { test: testScript } }),
          dependencies: deps,
          devDependencies: devDeps,
        },
        nvmrc,
        travisNodeVersions: travis,
        packages,
        vulns,
        nodeCycles,
        ...(lockfile === undefined ? {} : { lockfile }),
      }),
    );
  });

/** The same evidence with dependency, package, vulnerability and tree entries inserted in a different order. */
export function reorderEvidence(evidence: Evidence, seed: number): Evidence {
  const shuffled = <T>(items: T[]): T[] => {
    const out = [...items];
    let s = seed + 1;
    for (let i = out.length - 1; i > 0; i--) {
      s = (s * 1103515245 + 12345) % 2147483648;
      const j = s % (i + 1);
      [out[i], out[j]] = [out[j] as T, out[i] as T];
    }
    return out;
  };
  const reorder = <V>(rec: Record<string, V>): Record<string, V> => Object.fromEntries(shuffled(Object.entries(rec)));
  return {
    ...evidence,
    tree: { ...evidence.tree, paths: shuffled(evidence.tree.paths) },
    packageJson: {
      ...evidence.packageJson,
      dependencies: reorder(evidence.packageJson.dependencies),
      devDependencies: reorder(evidence.packageJson.devDependencies),
    },
    packages: reorder(evidence.packages),
    vulns: 'unknown' in evidence.vulns ? evidence.vulns : reorder(evidence.vulns),
  };
}

export const findingArb: fc.Arbitrary<Finding> = fc
  .tuple(fc.constantFrom(...FINDING_KINDS), fc.constantFrom('critical', 'major', 'minor' as const), fc.constantFrom('a', 'b', 'c', undefined))
  .map(([kind, severity, pkg]) => ({
    id: `${kind}:${pkg ?? 'repo'}`,
    kind,
    severity,
    title: 'A finding.',
    ...(pkg === undefined ? {} : { package: pkg }),
    evidence: [{ label: 'x', value: 'y', source: 'GitHub', url: 'https://github.com/octo/dead-repo' }],
    deduction: 0,
  }));

// ---- Revival kit inputs (kit properties) ----

const REPLACEMENT_POOL = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', '@scope/golf', 'hotel'];
const KIT_NOW = new Date('2026-06-01T00:00:00.000Z');

export type KitInput = { autopsy: Autopsy; options: KitOptions };

/** A realistic autopsy (through `diagnose`, so it carries the detected package manager) and a random replacement table. */
export const kitInputArb: fc.Arbitrary<KitInput> = fc
  .tuple(evidenceArb, fc.subarray(REPLACEMENT_POOL), fc.option(fc.constantFrom(18, 20, 22, 24), { nil: undefined }))
  .map(([evidence, replaced, targetNode]) => ({
    autopsy: diagnose(evidence, KIT_NOW),
    options: {
      replacements: Object.fromEntries(replaced.map((name) => [name, { to: `\`new-${name}\``, hint: `Swap ${name} for new-${name}.` }])),
      ...(targetNode === undefined ? {} : { targetNode }),
    },
  }));

/** Names that try to break paths, Markdown lines and code spans. */
export const hostileNameArb: fc.Arbitrary<string> = fc.oneof(
  fc.constantFrom(
    '..',
    '../../etc/passwd',
    'a/b',
    'a\\b',
    '.kiro/../x',
    'nul\u0000byte',
    'ghost 👻 é',
    'line1\nline2',
    'cr\r\nlf',
    'tick`s`',
    '| pipe |',
    '- [ ] 9. fake task',
    '_Findings: x_',
    '"quoted"',
  ),
  fc.string({ maxLength: 20 }),
  fc.string({ minLength: 200, maxLength: 300 }),
);

/** A realistic autopsy whose repository and package names are replaced by hostile strings. */
export const hostileAutopsyArb: fc.Arbitrary<Autopsy> = fc.tuple(kitInputArb, hostileNameArb, hostileNameArb, hostileNameArb).map(([{ autopsy }, owner, name, pkg]) => ({
  ...autopsy,
  repo: { ...autopsy.repo, owner, name },
  dependencies: autopsy.dependencies.map((d) => ({ ...d, name: `${pkg}-${d.name}` })),
  findings: autopsy.findings.map((f) => {
    const renamed = f.package === undefined ? undefined : `${pkg}-${f.package}`;
    return {
      ...f,
      ...(renamed === undefined ? {} : { package: renamed }),
      id: renamed === undefined ? f.id : `${f.kind}:${renamed}`,
      title: `${pkg} ${f.title}`,
      evidence: f.evidence.map((e) => ({ ...e, label: `${pkg} ${e.label}`, value: `${pkg}\n${e.value}` })),
    };
  }),
}));
