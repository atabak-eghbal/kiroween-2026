import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildKit } from './build-kit.js';
import { commandsFor, detectPackageManager } from './package-manager.js';
import { kitInputArb } from '../test-arbitraries.js';
import { parseTasks } from './test-helpers.js';

const pathsArb = fc.array(
  fc.constantFrom('package.json', 'pnpm-lock.yaml', 'yarn.lock', 'package-lock.json', 'packages/a/yarn.lock', 'src/index.js', 'sub/pnpm-lock.yaml'),
  { maxLength: 8 },
);

describe('package manager properties', () => {
  // Property 15, validates 12.1 and 12.2: root pnpm-lock.yaml wins, then root yarn.lock, otherwise npm.
  it('Property 15: detection follows the root lockfiles', () => {
    fc.assert(
      fc.property(pathsArb, (paths) => {
        const expected = paths.includes('pnpm-lock.yaml') ? 'pnpm' : paths.includes('yarn.lock') ? 'yarn' : 'npm';
        expect(detectPackageManager(paths)).toBe(expected);
      }),
      { numRuns: 200 },
    );
  });

  // Property 15, validates 12.3: the detected commands are in every hook, the policy and every task.
  it('Property 15: the detected commands are used everywhere', () => {
    fc.assert(
      fc.property(kitInputArb, ({ autopsy, options }) => {
        const pm = detectPackageManager(options.treePaths);
        const { install, test, installAndTest } = commandsFor(pm);
        const kit = buildKit(autopsy, options);
        expect(kit['.kiro/hooks/revival-verify-on-change.json']).toContain(JSON.stringify(installAndTest).slice(1, -1));
        expect(kit['.kiro/hooks/revival-verify-after-task.json']).toContain(install);
        expect(kit['.kiro/steering/revival-policy.md']).toContain(`\`${install}\``);
        expect(kit['.kiro/specs/revival/design.md']).toContain(`\`${test}\``);
        for (const task of parseTasks(kit['.kiro/specs/revival/tasks.md'] as string)) {
          expect(task.text).toContain(`run \`${install}\` and \`${test}\``);
        }
        for (const other of (['npm', 'pnpm', 'yarn'] as const).filter((p) => p !== pm)) {
          expect(kit['.kiro/steering/revival-policy.md']).not.toContain(`\`${commandsFor(other).install}\``);
        }
      }),
      { numRuns: 200 },
    );
  });

  it('falls back to npm without tree paths', () => {
    fc.assert(
      fc.property(kitInputArb, ({ autopsy }) => {
        expect(buildKit(autopsy)['.kiro/steering/revival-policy.md']).toContain('`npm install --no-audit --no-fund`');
      }),
      { numRuns: 200 },
    );
  });
});
