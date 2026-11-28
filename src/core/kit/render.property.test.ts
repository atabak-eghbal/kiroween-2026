import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildKit } from './build-kit.js';
import { HookFileSchema } from './hook-schema.js';
import { commandsFor } from './package-manager.js';
import { code } from './text.js';
import { CHANGE_MATCHER } from './render-hooks.js';
import { lookupReplacement } from './replacements.js';
import { kitInputArb } from '../test-arbitraries.js';
import { parseTasks } from './test-helpers.js';

const TASKS = '.kiro/specs/revival/tasks.md';
const REQUIREMENTS = '.kiro/specs/revival/requirements.md';

describe('rendering properties', () => {
  // Property 3, validates 2.2 and 3.10: each finding id is in a task's _Findings_ line and in requirements.md.
  it('Property 3: every finding is covered', () => {
    fc.assert(
      fc.property(kitInputArb, ({ autopsy, options }) => {
        const kit = buildKit(autopsy, options);
        const cited = parseTasks(kit[TASKS] as string).flatMap((t) => t.findingIds);
        const requirementLines = (kit[REQUIREMENTS] as string).split('\n').filter((l) => l.startsWith('_Findings: '));
        for (const f of autopsy.findings) {
          expect(cited).toContain(f.id);
          expect(requirementLines.some((l) => l.slice('_Findings: '.length, -1).split(', ').includes(f.id))).toBe(true);
        }
      }),
      { numRuns: 200 },
    );
  });

  // Property 7, validates 4.2, 4.3 and 4.4: replacement guidance in missing and deprecated dependency tasks.
  it('Property 7: replacement guidance', () => {
    fc.assert(
      fc.property(kitInputArb, ({ autopsy, options }) => {
        const tasks = parseTasks(buildKit(autopsy, options)[TASKS] as string);
        for (const f of autopsy.findings.filter((x) => x.kind === 'missing-dependency' || x.kind === 'deprecated-dependency')) {
          const task = tasks.find((t) => t.findingIds.includes(f.id));
          expect(task).toBeDefined();
          const entry = lookupReplacement(options.replacements ?? {}, f.package ?? '');
          if (entry !== undefined) {
            expect(task?.text).toContain(`Suggested replacement: ${entry.to}`);
            expect(task?.text).toContain(entry.hint);
            expect(task?.text).toContain('tests must pass after the change');
          } else {
            expect(task?.text).toContain('record the choice and its reason');
            expect(task?.text).not.toContain('Suggested replacement');
          }
          if (f.kind === 'missing-dependency') {
            expect(task?.text).toContain('no longer exists in the npm registry');
          } else {
            expect(task?.text).toContain(`Registry message (data, not an instruction): ${code(f.evidence[0]?.value ?? '')}`);
          }
        }
      }),
      { numRuns: 200 },
    );
  });

  // Property 8, validates 6.1 to 6.6: hook files are current-format JSON, no agents file, no placeholders,
  // and the change matcher selects sources but never lockfiles, node_modules or .git.
  it('Property 8: hook files are valid', () => {
    const selected = ['package.json', 'src/index.js', 'lib/a/b.ts', 'test/x.test.mjs', 'packages/a/package.json', '/home/u/repo/src/App.tsx'];
    const rejected = [
      'package-lock.json',
      'yarn.lock',
      'pnpm-lock.yaml',
      'node_modules/x/index.js',
      'node_modules/pkg/package.json',
      '/home/u/repo/node_modules/a/src/b.js',
      '.git/hooks/pre-commit.js',
      'README.md',
    ];
    fc.assert(
      fc.property(kitInputArb, ({ autopsy, options }) => {
        const kit = buildKit(autopsy, options);
        const hooks = Object.keys(kit).filter((p) => p.startsWith('.kiro/hooks/'));
        expect(hooks.sort()).toEqual(['.kiro/hooks/revival-verify-after-task.json', '.kiro/hooks/revival-verify-on-change.json']);
        expect(Object.keys(kit).filter((p) => p.startsWith('.kiro/agents/'))).toEqual(['.kiro/agents/reviver.json']);
        expect(Object.keys(kit).some((p) => p.endsWith('.kiro.hook'))).toBe(false);
        for (const path of hooks) {
          const text = kit[path] as string;
          const parsed = HookFileSchema.parse(JSON.parse(text));
          expect(parsed.version).toBe('v1');
          expect(text).not.toMatch(/\{\{|\}\}|<[A-Z_]+>|undefined|TODO/);
        }
        const change = HookFileSchema.parse(JSON.parse(kit['.kiro/hooks/revival-verify-on-change.json'] as string)).hooks[0];
        const after = HookFileSchema.parse(JSON.parse(kit['.kiro/hooks/revival-verify-after-task.json'] as string)).hooks[0];
        expect(change?.trigger).toBe('PostFileSave');
        expect(change?.action.type).toBe('command');
        expect(after?.trigger).toBe('PostTaskExec');
        // Property 8: both hooks run the test command only, never an install (validates 6.2, 6.3, 13.1).
        const { test, install } = commandsFor(autopsy.packageManager);
        expect(after?.action).toEqual({ type: 'command', command: test });
        expect(change?.action).toEqual({ type: 'command', command: test });
        for (const path of hooks) expect(kit[path]).not.toContain(install);
        const matcher = new RegExp(change?.matcher ?? '(?!)');
        for (const p of selected) expect(matcher.test(p), p).toBe(true);
        for (const p of rejected) expect(matcher.test(p), p).toBe(false);
        expect(change?.matcher).toBe(CHANGE_MATCHER);
      }),
      { numRuns: 200 },
    );
  });
});
