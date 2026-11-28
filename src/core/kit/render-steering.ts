import { commandsFor } from './package-manager.js';
import { code } from './text.js';
import type { PackageManager } from '../types.js';

/** Fixed policy text. It depends only on the repository name and the package manager, never on the findings. */
export function renderSteering(repoName: string, pm: PackageManager): string {
  const cmd = commandsFor(pm);
  return `---
inclusion: always
---

# Revival policy: ${code(repoName)}

You are reviving the abandoned repository ${code(repoName)}. The revival spec is in \`.kiro/specs/revival/\`. Run its
tasks in order, one at a time.

## Baseline first
Task 1 gets the existing test suite green on the target Node.js. Until that task is done, the rules "one major
upgrade per task" and "the tests must pass after each task" do not apply: a dead build or test toolchain may be
replaced, and several development tools may be upgraded together when they only work as a set. Even then, never
delete, skip or weaken a test, and change library source only when a removed Node.js API forces it.

After the baseline task, both rules apply strictly. Each later task keeps the baseline test count recorded in
\`.kiro/specs/revival/design.md\`, or explains any change.

## Rules
- After the baseline task: one major upgrade per task. Never combine two major upgrades in one change.
- Keep the public API unchanged: exports, CLI flags and documented options.
- After the baseline task: the tests must pass after each task. Verify with \`${cmd.install}\` and \`${cmd.test}\`.
- Prefer a maintained replacement package over re-implementing its behavior.
- Do not touch files that are unrelated to the task.
- Never weaken, skip or delete a test.
- After the baseline task, stop and report when a test fails. Do not start the next task.

## Verification commands
- Install: \`${cmd.install}\`
- Test: \`${cmd.test}\`
`;
}
