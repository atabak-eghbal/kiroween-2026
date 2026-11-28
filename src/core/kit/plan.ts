import type { Autopsy, Finding, FindingKind, PackageManager } from '../types.js';
import { commandsFor } from './package-manager.js';
import { lookupReplacement } from './replacements.js';
import { code, compareText, oneLine } from './text.js';
import type { KitOptions, ResolvedKitOptions, RevivalTask, TaskGroup } from './types.js';
import { resolveOptions } from './options.js';

/** Order of the generated requirements, and of the task groups that satisfy them. */
export const REQUIREMENT_ORDER: readonly FindingKind[] = [
  'no-tests',
  'runtime-eol',
  'missing-dependency',
  'deprecated-dependency',
  'vulnerable-dependency',
  'majors-behind',
  'dead-ci',
  'no-lockfile',
];

const GROUP_OF: Record<FindingKind, TaskGroup> = {
  'no-tests': 'safety-net',
  'runtime-eol': 'runtime',
  'missing-dependency': 'replace',
  'deprecated-dependency': 'replace',
  'vulnerable-dependency': 'vulnerable',
  'majors-behind': 'major',
  'dead-ci': 'ci',
  'no-lockfile': 'lockfile',
};
export const GROUP_ORDER: readonly TaskGroup[] = ['safety-net', 'runtime', 'replace', 'vulnerable', 'major', 'ci', 'lockfile'];
const SEVERITY_RANK = { critical: 0, major: 1, minor: 2 } as const;

/** Requirement number of each finding kind that is present, in `REQUIREMENT_ORDER`. */
export function requirementNumbers(findings: readonly Finding[]): Map<FindingKind, number> {
  const present = new Set(findings.map((f) => f.kind));
  const numbers = new Map<FindingKind, number>();
  for (const kind of REQUIREMENT_ORDER) if (present.has(kind)) numbers.set(kind, numbers.size + 1);
  return numbers;
}

const LOCKFILE: Record<PackageManager, string> = { npm: 'package-lock.json', pnpm: 'pnpm-lock.yaml', yarn: 'yarn.lock' };

function replacementLines(finding: Finding, options: ResolvedKitOptions): string[] {
  const entry = finding.package === undefined ? undefined : lookupReplacement(options.replacements, finding.package);
  const lines: string[] = [];
  if (finding.kind === 'missing-dependency') {
    lines.push('The package no longer exists in the npm registry. Find where the code uses it before choosing a replacement.');
  } else {
    // Evidence item 1 is the deprecation message of the version at death (see the deprecated-dependency detector).
    const message = finding.evidence[0]?.value ?? '';
    lines.push(`npm deprecation message: "${oneLine(message)}"`);
  }
  if (entry !== undefined) {
    lines.push(`Suggested replacement: ${entry.to}. ${entry.hint}`);
    lines.push('The suggestion is not certain: the tests must pass after the change, or revert it and report.');
  } else {
    lines.push(
      'No replacement is suggested for this package. Choose a maintained replacement per the revival policy, and record the choice and its reason in `.kiro/specs/revival/design.md` before changing code.',
    );
  }
  return lines;
}

function bodyFor(finding: Finding, options: ResolvedKitOptions, alsoReplaced: ReadonlySet<string>): string[] {
  const pm = options.packageManager;
  const cmd = commandsFor(pm);
  const pkg = finding.package ?? '';
  const node = options.targetNode;
  switch (finding.kind) {
    case 'no-tests':
      return [
        'Add a minimal smoke test that loads the package entry point and checks the shape of its exports.',
        'Add a `test` script to `package.json` that runs it (`node --test` needs no new dependency).',
        'Confirm the test passes on the untouched code before any later task changes it.',
      ];
    case 'runtime-eol':
      return [
        `Set \`engines.node\` in \`package.json\` to \`>=${node}\` and the content of \`.nvmrc\` to \`${node}\`.`,
        'Fix only the breakage caused by Node.js APIs that were removed; change nothing else.',
      ];
    case 'missing-dependency':
    case 'deprecated-dependency':
      return replacementLines(finding, options);
    case 'vulnerable-dependency':
      return [
        `Upgrade ${code(pkg)} to the smallest version that fixes the advisories listed under Evidence.`,
        'Do not jump a major version unless that is the only fix; if it is, say so before changing code.',
      ];
    case 'majors-behind': {
      const at = finding.evidence.find((e) => e.label === 'Version at time of death')?.value;
      const latest = finding.evidence.find((e) => e.label === 'Latest version')?.value;
      const span = at !== undefined && latest !== undefined ? ` from ${code(at)} to ${code(latest)}` : ' to its latest major version';
      const lines = [
        `Upgrade ${code(pkg)}${span}, reading the changelog of every major version in between.`,
        'Upgrade this one dependency only.',
      ];
      if (alsoReplaced.has(pkg)) lines.push(`If ${code(pkg)} was already replaced by an earlier task, mark this task done without changes.`);
      return lines;
    }
    case 'dead-ci':
      return [
        `Add \`.github/workflows/ci.yml\`: check out the code, set up Node.js ${node} with \`actions/setup-node\`, run \`${cmd.install}\`, then \`${cmd.test}\`.`,
        'Remove `.travis.yml`.',
      ];
    case 'no-lockfile':
      return [`Run \`${cmd.install}\` and commit the generated \`${LOCKFILE[pm]}\`.`];
  }
}

function titleFor(finding: Finding, options: ResolvedKitOptions): string {
  const pkg = finding.package === undefined ? '' : code(finding.package);
  switch (finding.kind) {
    case 'no-tests':
      return 'Add a smoke test and a working test script';
    case 'runtime-eol':
      return `Bump Node.js to ${options.targetNode}`;
    case 'missing-dependency':
      return `Replace missing dependency ${pkg}`;
    case 'deprecated-dependency':
      return `Replace deprecated dependency ${pkg}`;
    case 'vulnerable-dependency':
      return `Fix known vulnerabilities in ${pkg}`;
    case 'majors-behind':
      return `Upgrade ${pkg} to the latest major version`;
    case 'dead-ci':
      return 'Replace Travis CI with GitHub Actions';
    case 'no-lockfile':
      return `Add and commit ${code(LOCKFILE[options.packageManager])}`;
  }
}

type Keyed = { finding: Finding; key: [number, number, number, number, string] };

/** One task per finding, ordered by the single composite key (Requirement 3.1 to 3.6). */
export function planTasks(autopsy: Autopsy, kitOptions?: KitOptions): RevivalTask[] {
  const options = resolveOptions(autopsy, kitOptions);
  const numbers = requirementNumbers(autopsy.findings);
  const depKind = new Map(autopsy.dependencies.map((d) => [d.name, d.kind] as const));
  const replaced = new Set(
    autopsy.findings
      .filter((f) => (f.kind === 'missing-dependency' || f.kind === 'deprecated-dependency') && f.package !== undefined)
      .map((f) => f.package as string),
  );

  const keyed: Keyed[] = autopsy.findings.map((finding) => ({
    finding,
    key: [
      GROUP_ORDER.indexOf(GROUP_OF[finding.kind]),
      finding.kind === 'missing-dependency' ? 0 : finding.kind === 'deprecated-dependency' ? 1 : 0,
      finding.kind === 'vulnerable-dependency' ? SEVERITY_RANK[finding.severity] : 0,
      depKind.get(finding.package ?? '') === 'dev' ? 1 : 0,
      finding.package ?? '',
    ],
  }));
  keyed.sort(
    (a, b) =>
      a.key[0] - b.key[0] ||
      a.key[1] - b.key[1] ||
      a.key[2] - b.key[2] ||
      a.key[3] - b.key[3] ||
      compareText(a.key[4], b.key[4]) ||
      compareText(a.finding.id, b.finding.id),
  );

  return keyed.map(({ finding }, i) => ({
    n: i + 1,
    group: GROUP_OF[finding.kind],
    title: titleFor(finding, options),
    body: bodyFor(finding, options, replaced),
    findingIds: [finding.id],
    evidence: finding.evidence,
    requirement: numbers.get(finding.kind) as number,
  }));
}
