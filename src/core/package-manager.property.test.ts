import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { diagnose } from './diagnose.js';
import { detectPackageManager } from './package-manager.js';
import { evidenceArb } from './test-arbitraries.js';
import { NOW } from './test-evidence.js';

const pathsArb = fc.array(
  fc.constantFrom('package.json', 'pnpm-lock.yaml', 'yarn.lock', 'package-lock.json', 'packages/a/yarn.lock', 'src/index.js', 'sub/pnpm-lock.yaml'),
  { maxLength: 8 },
);

describe('package manager detection properties', () => {
  // Property 12, validates 4.13: root pnpm-lock.yaml wins, then root yarn.lock, otherwise npm.
  it('Property 12: detection follows the root lockfiles', () => {
    fc.assert(
      fc.property(pathsArb, (paths) => {
        const expected = paths.includes('pnpm-lock.yaml') ? 'pnpm' : paths.includes('yarn.lock') ? 'yarn' : 'npm';
        expect(detectPackageManager(paths)).toBe(expected);
      }),
      { numRuns: 200 },
    );
  });

  // Property 12, validates 4.13: the autopsy reports what the tree says.
  it('Property 12: diagnose reports the detected manager', () => {
    fc.assert(
      fc.property(evidenceArb, pathsArb, (evidence, paths) => {
        const withTree = { ...evidence, tree: { ...evidence.tree, paths } };
        expect(diagnose(withTree, NOW).packageManager).toBe(detectPackageManager(paths));
      }),
      { numRuns: 200 },
    );
  });
});
