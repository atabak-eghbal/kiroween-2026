import { MAX_DEPENDENCIES } from '../diagnose.js';
import type { Autopsy, EvidenceItem, Finding, FindingKind } from '../types.js';
import { describeUnknown } from './availability.js';
import { commandsFor } from './package-manager.js';
import { BASELINE_REQUIREMENT, REQUIREMENT_ORDER, requirementNumbers } from './plan.js';
import { lookupReplacement } from './replacements.js';
import { code, oneLine } from './text.js';
import type { ResolvedKitOptions, RevivalTask } from './types.js';

const evidenceLine = (e: EvidenceItem): string => `Evidence: ${oneLine(e.label)}: ${oneLine(e.value)} (${oneLine(e.source)}, ${oneLine(e.url)})`;
const cell = (text: string): string => oneLine(text).replaceAll('|', '\\|');
const repoName = (autopsy: Autopsy): string => `${autopsy.repo.owner}/${autopsy.repo.name}`;

type KindText = { title: string; story: string; criteria: (cmd: { test: string }, node: number) => string[]; perFinding?: (f: Finding) => string };

const KIND_TEXT: Record<FindingKind, KindText> = {
  'no-tests': {
    title: 'The repository has a working test suite',
    story: 'As a maintainer, I want a test suite that runs, so that every later change can be verified.',
    criteria: (cmd) => [`WHEN \`${cmd.test}\` is run, THE SYSTEM SHALL exit with code 0 and run at least one test.`],
  },
  'runtime-eol': {
    title: 'The repository targets a supported Node.js release',
    story: 'As a maintainer, I want the declared Node.js version to be supported, so that the package installs and runs on current systems.',
    criteria: (cmd, node) => [
      `THE SYSTEM SHALL declare Node.js ${node} in \`engines.node\` and in \`.nvmrc\`.`,
      `WHEN \`${cmd.test}\` is run on Node.js ${node}, THE SYSTEM SHALL exit with code 0.`,
    ],
  },
  'missing-dependency': {
    title: 'No dependency is missing from the npm registry',
    story: 'As a maintainer, I want every dependency to be installable, so that a fresh install succeeds.',
    criteria: () => [],
    perFinding: (f) => `THE SYSTEM SHALL NOT depend on ${code(f.package ?? '')}, and WHEN a replacement is installed, THE SYSTEM SHALL pass the tests.`,
  },
  'deprecated-dependency': {
    title: 'No dependency is deprecated',
    story: 'As a maintainer, I want to depend on maintained packages, so that fixes keep arriving.',
    criteria: () => [],
    perFinding: (f) => `THE SYSTEM SHALL NOT depend on the deprecated package ${code(f.package ?? '')}, and WHEN a replacement is installed, THE SYSTEM SHALL pass the tests.`,
  },
  'vulnerable-dependency': {
    title: 'No dependency has a known vulnerability',
    story: 'As a maintainer, I want dependencies without known advisories, so that users are not exposed to them.',
    criteria: () => [],
    perFinding: (f) => `THE SYSTEM SHALL use a version of ${code(f.package ?? '')} that none of the listed advisories affects, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.`,
  },
  'majors-behind': {
    title: 'Dependencies are on their latest major version',
    story: 'As a maintainer, I want current dependencies, so that upgrades stay small.',
    criteria: () => [],
    perFinding: (f) => `THE SYSTEM SHALL use the latest major version of ${code(f.package ?? '')} unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.`,
  },
  'dead-ci': {
    title: 'Continuous integration runs on a live service',
    story: 'As a maintainer, I want CI that runs, so that every push is verified.',
    criteria: (cmd, node) => [
      `WHEN a commit is pushed, THE SYSTEM SHALL run install and \`${cmd.test}\` in GitHub Actions on Node.js ${node}.`,
      'THE SYSTEM SHALL NOT keep `.travis.yml`.',
    ],
  },
  'no-lockfile': {
    title: 'The repository commits a lockfile',
    story: 'As a maintainer, I want a committed lockfile, so that installs are reproducible.',
    criteria: () => ['THE SYSTEM SHALL commit a lockfile at the repository root.'],
  },
};

export function renderRequirements(autopsy: Autopsy, options: ResolvedKitOptions): string {
  const name = repoName(autopsy);
  const cmd = commandsFor(options.packageManager);
  const numbers = requirementNumbers(autopsy.findings);
  const out: string[] = [
    '# Requirements: revival',
    '',
    '## Introduction',
    `Revival of ${code(name)}, derived from a Séance autopsy. Time of death: ${autopsy.timeOfDeath}. Verdict: ${autopsy.verdict}, revivability score ${autopsy.score}/100. Evidence fetched at ${autopsy.fetchedAt}.`,
    '',
    autopsy.findings.length === 0
      ? 'The autopsy found no problems to fix, so the only requirement is the green baseline.'
      : 'Requirement 1 is the green baseline that every revival starts with. Each later requirement covers one kind of finding and cites the findings it covers.',
    '',
    `## Requirement ${BASELINE_REQUIREMENT}: The repository has a green baseline on Node.js ${options.targetNode}`,
    '**User story:** As a maintainer, I want the existing tests to run and pass on a current Node.js, so that every later change can be checked against them.',
    '',
    '#### Acceptance criteria',
    `1. WHEN \`${cmd.install}\` is run on Node.js ${options.targetNode}, THE SYSTEM SHALL succeed.`,
    `2. WHEN \`${cmd.test}\` is run on Node.js ${options.targetNode}, THE SYSTEM SHALL run the existing tests and exit with code 0.`,
    '3. THE SYSTEM SHALL NOT delete, skip or weaken any existing test to reach a green baseline.',
    '4. THE SYSTEM SHALL record the baseline test count in `.kiro/specs/revival/design.md`.',
    '',
    '#### Findings',
    'None: this requirement applies to every revival and has no finding of its own.',
  ];
  for (const kind of REQUIREMENT_ORDER) {
    const n = numbers.get(kind);
    if (n === undefined) continue;
    const text = KIND_TEXT[kind];
    const findings = autopsy.findings.filter((f) => f.kind === kind);
    const criteria = [...text.criteria(cmd, options.targetNode), ...(text.perFinding === undefined ? [] : findings.map(text.perFinding))];
    out.push('', `## Requirement ${n}: ${text.title}`, `**User story:** ${text.story}`, '', '#### Acceptance criteria');
    criteria.forEach((c, i) => out.push(`${i + 1}. ${c}`));
    out.push('', '#### Findings');
    for (const f of findings) {
      out.push(`- ${code(f.id)} (${f.severity}): ${oneLine(f.title)}`);
      for (const e of f.evidence) out.push(`  - ${evidenceLine(e)}`);
    }
    out.push('', `_Findings: ${findings.map((f) => oneLine(f.id)).join(', ')}_`);
  }
  return out.join('\n');
}

export function renderDesign(autopsy: Autopsy, options: ResolvedKitOptions, taskCount: number): string {
  const name = repoName(autopsy);
  const cmd = commandsFor(options.packageManager);
  const out: string[] = [
    '# Design: revival',
    '',
    '## Summary',
    `- Repository: ${code(name)} (${autopsy.repo.htmlUrl})`,
    `- Time of death: ${autopsy.timeOfDeath} (last commit on ${code(autopsy.repo.defaultBranch)})`,
    `- Verdict: ${autopsy.verdict}, revivability score ${autopsy.score}/100`,
    `- Findings: ${autopsy.findings.length}; revival tasks: ${taskCount}`,
    `- Evidence fetched at ${autopsy.fetchedAt} (engine ${oneLine(autopsy.engineVersion)})`,
    '',
    '## Verification commands',
    `- Package manager: ${options.packageManager}`,
    `- Install: \`${cmd.install}\``,
    `- Test: \`${cmd.test}\``,
    '',
    '## Baseline',
    `Task 1 gets the existing test suite green on Node.js ${options.targetNode}. Kiro records the result here when that task is done; every later task keeps this test count or explains the change.`,
    '- Test count: not yet recorded',
    '- Toolchain changes: not yet recorded',
  ];

  const runtime = autopsy.findings.find((f) => f.kind === 'runtime-eol');
  if (runtime !== undefined) {
    out.push('', '## Node.js target', `The repository declares an end-of-life Node.js release. The revival targets Node.js ${options.targetNode}.`);
    for (const e of runtime.evidence) out.push(`- ${evidenceLine(e)}`);
  }

  const replaced = autopsy.findings.filter((f) => f.kind === 'missing-dependency' || f.kind === 'deprecated-dependency');
  out.push('', '## Replacement decisions');
  if (replaced.length === 0) {
    out.push('No dependency needs a replacement.');
  } else {
    out.push('| Package | Finding | Decision |', '|---|---|---|');
    for (const f of replaced) {
      const entry = f.package === undefined ? undefined : lookupReplacement(options.replacements, f.package);
      const decision = entry === undefined ? 'To be decided by Kiro; record the choice and its reason here before changing code.' : `Suggested: ${entry.to}. ${entry.hint}`;
      out.push(`| ${cell(f.package ?? '')} | ${cell(f.id)} | ${cell(decision)} |`);
    }
  }

  if (autopsy.truncated !== null) {
    out.push('', '## Truncated analysis', `The autopsy analyzed the first ${MAX_DEPENDENCIES} dependencies only. ${autopsy.truncated.skipped} dependencies were not analyzed.`);
  }
  if (autopsy.unknownSections.length > 0) {
    out.push('', '## Not examined', 'Séance could not read these sources, so this kit may be incomplete:');
    for (const s of describeUnknown(autopsy.unknownSections)) out.push(`- ${s}`);
  }
  return out.join('\n');
}

export function renderTasks(tasks: readonly RevivalTask[], options: ResolvedKitOptions): string {
  const cmd = commandsFor(options.packageManager);
  const out = ['# Implementation plan: revival', ''];
  out.push('Run the tasks in order and follow `.kiro/steering/revival-policy.md`.', '');
  if (tasks.length <= 1) {
    out.push('No other revival work was found: the autopsy has no findings, so the baseline task is the only task.', '');
  }
  for (const t of tasks) {
    out.push(`- [ ] ${t.n}. ${t.title}`);
    for (const line of t.body) out.push(`  - ${oneLine(line)}`);
    for (const e of t.evidence) out.push(`  - ${evidenceLine(e)}`);
    if (t.group === 'baseline') {
      out.push(
        `  - Verify: on Node.js ${options.targetNode}, a clean \`${cmd.install}\` succeeds and \`${cmd.test}\` runs the existing tests and passes. If you cannot get there without deleting, skipping or weakening a test, stop and report; do not start the next task.`,
        `  - _Requirements: ${t.requirement}_`,
      );
      continue;
    }
    out.push(
      `  - Verify: run \`${cmd.install}\` and \`${cmd.test}\`. The test count must equal the baseline test count recorded in \`.kiro/specs/revival/design.md\`, or you must explain the change. If anything fails, stop and report; do not start the next task.`,
      `  - _Requirements: ${t.requirement}_`,
      `  - _Findings: ${t.findingIds.map(oneLine).join(', ')}_`,
    );
  }
  return out.join('\n');
}
