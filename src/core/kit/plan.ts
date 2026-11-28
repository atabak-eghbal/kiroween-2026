import { COMMIT_SHA } from '../types.js';
import type { Autopsy, Finding, FindingKind, PackageManager } from '../types.js';
import { commandsFor } from './package-manager.js';
import { lookupReplacement } from './replacements.js';
import { code, compareText, data } from './text.js';
import type { KitOptions, ResolvedKitOptions, RevivalTask, TaskGroup } from './types.js';
import { resolveOptions } from './options.js';

/** Order of the generated requirements, and of the task groups that satisfy them. */
export const REQUIREMENT_ORDER: readonly FindingKind[] = [
  'no-tests',
  'runtime-eol',
  'obsolete-node-floor',
  'missing-dependency',
  'deprecated-dependency',
  'vulnerable-dependency',
  'majors-behind',
  'dead-ci',
  'no-lockfile',
];

/** The `no-tests` finding has no task of its own: the baseline task adds the smoke test (Requirement 3.2). */
type TaskKind = Exclude<FindingKind, 'no-tests'>;

const GROUP_OF: Record<TaskKind, TaskGroup> = {
  'runtime-eol': 'runtime',
  'obsolete-node-floor': 'floor',
  'missing-dependency': 'replace',
  'deprecated-dependency': 'replace',
  'vulnerable-dependency': 'vulnerable',
  'majors-behind': 'major',
  'dead-ci': 'ci',
  'no-lockfile': 'lockfile',
};
export const GROUP_ORDER: readonly TaskGroup[] = ['baseline', 'runtime', 'floor', 'replace', 'vulnerable', 'major', 'ci', 'lockfile'];
const SEVERITY_RANK = { critical: 0, major: 1, minor: 2 } as const;

/** Title of task 1 of every kit. */
export const BASELINE_TITLE = 'Get the patient breathing: establish a green baseline';
/** Requirement 1 of every generated requirements.md is the baseline; finding kinds are numbered after it. */
export const BASELINE_REQUIREMENT = 1;

/**
 * Requirement number of each finding kind that is present, in `REQUIREMENT_ORDER`, starting after the baseline.
 * `no-tests` has none: generated Requirement 1 covers it.
 */
export function requirementNumbers(findings: readonly Finding[]): Map<FindingKind, number> {
  const present = new Set(findings.map((f) => f.kind));
  const numbers = new Map<FindingKind, number>();
  for (const kind of REQUIREMENT_ORDER) if (kind !== 'no-tests' && present.has(kind)) numbers.set(kind, numbers.size + BASELINE_REQUIREMENT + 1);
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
    lines.push(data('Registry message', message));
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
      return []; // covered by the baseline task
    case 'runtime-eol':
      return [
        `Set \`engines.node\` in \`package.json\` to \`>=${node}\` and the content of \`.nvmrc\` to \`${node}\`.`,
        'Fix only the breakage caused by Node.js APIs that were removed; change nothing else.',
        `If the baseline task already moved the repository to Node.js ${node}, only confirm \`engines.node\`, \`.nvmrc\` and the CI configuration.`,
      ];
    case 'obsolete-node-floor':
      return [
        `Raise the minimum in \`engines.node\` in \`package.json\` to \`>=${node}\` and set the content of \`.nvmrc\` to \`${node}\`.`,
        'Change nothing else; the tests must pass on that Node.js version.',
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
      return BASELINE_TITLE;
    case 'runtime-eol':
      return `Bump Node.js to ${options.targetNode}`;
    case 'obsolete-node-floor':
      return 'Raise the declared Node floor';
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

/** The commit SHA the autopsy examined, only when it is safe to write into a command (Requirement 15.4). */
export function sourceSha(autopsy: Pick<Autopsy, 'commit'>): string | null {
  const sha = autopsy.commit?.sha;
  return sha !== undefined && COMMIT_SHA.test(sha) ? sha : null;
}

function baselineBody(autopsy: Autopsy, options: ResolvedKitOptions, hasNoTests: boolean): string[] {
  const cmd = commandsFor(options.packageManager);
  const node = options.targetNode;
  const sha = sourceSha(autopsy);
  const lines: string[] = [];
  if (sha !== null) {
    lines.push(
      `First, make sure the working tree is at the source commit ${code(sha)}, the commit this autopsy examined (${autopsy.timeOfDeath}): run ${code('git rev-parse HEAD')}, and if it differs run ${code(`git checkout ${sha}`)}. If the checkout would discard uncommitted work, stop and report.`,
    );
  }
  lines.push(
    'Work in an isolated checkout or container with no credentials: no tokens, SSH keys or cloud credentials in the environment.',
    'Before the first install, read the lifecycle scripts in `package.json` (`preinstall`, `install`, `postinstall`, `prepare`, `prepublish`). If they download or run remote code, or touch anything outside the repository, install with `' +
      cmd.installIgnoringScripts +
      '` first and decide what to run by hand. Hooks and agent permissions of this kit never install; installing is your decision, once, here.',
  );
  if (hasNoTests) {
    lines.push(
      `Goal: on Node.js ${node}, a clean \`${cmd.install}\` succeeds and a minimal smoke test passes through \`${cmd.test}\`. This repository has no tests (finding \`no-tests:repo\`), so the smoke test is the baseline.`,
      'Add a minimal smoke test that loads the package entry point and checks the shape of its exports. Add a `test` script to `package.json` that runs it (`node --test` needs no new dependency).',
      `Confirm \`${cmd.test}\` passes on the untouched library code. The hooks of this kit run the same test command.`,
      'Do not delete, skip or weaken any test. Do not change library source unless a Node.js API that was removed forces it.',
      'Record the smoke test count (the baseline test count) and every toolchain change under "Baseline" in `.kiro/specs/revival/design.md`.',
    );
    return lines;
  }
  lines.push(
    `Goal: on Node.js ${node}, a clean \`${cmd.install}\` succeeds and the EXISTING test suite runs and passes. Use the smallest change that works.`,
    'Start by running the install and the tests as they are, and read the first error. If both already succeed, only confirm that and record the test count.',
    'You may replace a dead build or test toolchain (for example gulp or grunt test pipelines) with direct package scripts that run the same test files.',
    'You may upgrade several development tools together when they only work as a set. The one-major-upgrade rule does not apply to this task.',
    'Do not delete, skip or weaken any test. Do not change library source unless a Node.js API that was removed forces it.',
    'Record the test count and every toolchain change under "Baseline" in `.kiro/specs/revival/design.md`.',
  );
  return lines;
}

type Keyed = { finding: Finding; key: [number, number, number, number, string] };

/** The baseline task, then one task per finding, ordered by the single composite key (Requirement 3.1 to 3.6, 3.13). */
export function planTasks(autopsy: Autopsy, kitOptions?: KitOptions): RevivalTask[] {
  const options = resolveOptions(autopsy, kitOptions);
  const numbers = requirementNumbers(autopsy.findings);
  const depKind = new Map(autopsy.dependencies.map((d) => [d.name, d.kind] as const));
  const replaced = new Set(
    autopsy.findings
      .filter((f) => (f.kind === 'missing-dependency' || f.kind === 'deprecated-dependency') && f.package !== undefined)
      .map((f) => f.package as string),
  );

  const noTests = autopsy.findings.find((f) => f.kind === 'no-tests');
  const keyed: Keyed[] = autopsy.findings.filter((f) => f.kind !== 'no-tests').map((finding) => ({
    finding,
    key: [
      GROUP_ORDER.indexOf(GROUP_OF[finding.kind as TaskKind]),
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

  const baseline: RevivalTask = {
    n: 1,
    group: 'baseline',
    title: BASELINE_TITLE,
    body: baselineBody(autopsy, options, noTests !== undefined),
    findingIds: noTests === undefined ? [] : [noTests.id],
    evidence: noTests === undefined ? [] : noTests.evidence,
    requirement: BASELINE_REQUIREMENT,
  };
  const findingTasks = keyed.map(({ finding }, i) => ({
    n: i + 2,
    group: GROUP_OF[finding.kind as TaskKind],
    title: titleFor(finding, options),
    body: bodyFor(finding, options, replaced),
    findingIds: [finding.id],
    evidence: finding.evidence,
    requirement: numbers.get(finding.kind) as number,
  }));
  return [baseline, ...findingTasks];
}
