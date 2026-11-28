import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildKit } from './build-kit.js';
import { commandsFor } from './package-manager.js';
import { kitInputArb } from '../test-arbitraries.js';
import { parseTasks } from './test-helpers.js';

describe('kit package manager properties', () => {
  // Property 15, validates 12.3: the autopsy's commands are in every hook, the policy and every task.
  it('Property 15: the detected commands are used everywhere', () => {
    fc.assert(
      fc.property(kitInputArb, ({ autopsy, options }) => {
        const pm = autopsy.packageManager;
        const { install, test, installAndTest } = commandsFor(pm);
        const kit = buildKit(autopsy, options);
        expect(kit['.kiro/hooks/revival-verify-on-change.json']).toContain(JSON.stringify(installAndTest).slice(1, -1));
        expect(kit['.kiro/hooks/revival-verify-after-task.json']).toContain(install);
        expect(kit['.kiro/steering/revival-policy.md']).toContain(`\`${install}\``);
        expect(kit['.kiro/specs/revival/design.md']).toContain(`\`${test}\``);
        for (const task of parseTasks(kit['.kiro/specs/revival/tasks.md'] as string)) {
          // The baseline task (task 1) words its check differently: "a clean `install` succeeds and `test` runs".
          expect(task.text).toContain(task.n === 1 ? `a clean \`${install}\` succeeds and \`${test}\` runs` : `run \`${install}\` and \`${test}\``);
        }
        for (const other of (['npm', 'pnpm', 'yarn'] as const).filter((p) => p !== pm)) {
          expect(kit['.kiro/steering/revival-policy.md']).not.toContain(`\`${commandsFor(other).install}\``);
        }
      }),
      { numRuns: 200 },
    );
  });

  it('uses npm for an autopsy of a repository without a pnpm or yarn lockfile', () => {
    fc.assert(
      fc.property(kitInputArb, ({ autopsy }) => {
        const npm = { ...autopsy, packageManager: 'npm' as const };
        expect(buildKit(npm)['.kiro/steering/revival-policy.md']).toContain('`npm install --no-audit --no-fund`');
      }),
      { numRuns: 200 },
    );
  });
});
