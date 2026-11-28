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

## Rules
- One major upgrade per task. Never combine two major upgrades in one change.
- Keep the public API unchanged: exports, CLI flags and documented options.
- The tests must pass after each task. Verify with \`${cmd.install}\` and \`${cmd.test}\`.
- Prefer a maintained replacement package over re-implementing its behavior.
- Do not touch files that are unrelated to the task.
- Stop and report when a test fails. Do not start the next task and do not weaken or delete the failing test.

## Verification commands
- Install: \`${cmd.install}\`
- Test: \`${cmd.test}\`
`;
}
