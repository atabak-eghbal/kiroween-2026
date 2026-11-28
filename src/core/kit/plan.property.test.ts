import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildKit } from './build-kit.js';
import { GROUP_ORDER } from './plan.js';
import { kitInputArb } from '../test-arbitraries.js';
import type { Autopsy, Finding } from '../types.js';
import { parseTasks, requirementNumbers } from './test-helpers.js';

const TASKS = '.kiro/specs/revival/tasks.md';
const REQUIREMENTS = '.kiro/specs/revival/requirements.md';
const GROUP_OF_KIND = {
  'no-tests': 'safety-net',
  'runtime-eol': 'runtime',
  'missing-dependency': 'replace',
  'deprecated-dependency': 'replace',
  'vulnerable-dependency': 'vulnerable',
  'majors-behind': 'major',
  'dead-ci': 'ci',
  'no-lockfile': 'lockfile',
} as const;
const SEVERITY = { critical: 0, major: 1, minor: 2 } as const;

function findingsOf(autopsy: Autopsy, ids: string[]): Finding[] {
  return ids.map((id) => autopsy.findings.find((f) => f.id === id) as Finding);
}

describe('task planning properties', () => {
  // Property 4, validates 3.9: every task cites at least one existing finding and an existing requirement.
  it('Property 4: every task cites an existing finding and requirement', () => {
    fc.assert(
      fc.property(kitInputArb, ({ autopsy, options }) => {
        const kit = buildKit(autopsy, options);
        const requirements = requirementNumbers(kit[REQUIREMENTS] as string);
        for (const task of parseTasks(kit[TASKS] as string)) {
          expect(task.findingIds.length).toBeGreaterThan(0);
          for (const id of task.findingIds) expect(autopsy.findings.map((f) => f.id)).toContain(id);
          expect(task.requirements.length).toBeGreaterThan(0);
          for (const r of task.requirements) expect(requirements).toContain(r);
        }
      }),
      { numRuns: 200 },
    );
  });

  // Property 5, validates 3.1, 3.2, 3.4, 3.5 and 3.6: group order, and the order inside groups (c), (d) and (e).
  it('Property 5: task order respects the rule', () => {
    fc.assert(
      fc.property(kitInputArb, ({ autopsy, options }) => {
        const tasks = parseTasks(buildKit(autopsy, options)[TASKS] as string);
        expect(tasks.map((t) => t.n)).toEqual(tasks.map((_, i) => i + 1));
        const depKind = new Map(autopsy.dependencies.map((d) => [d.name, d.kind]));
        const rows = tasks.map((t) => {
          const f = findingsOf(autopsy, t.findingIds)[0] as Finding;
          return { f, group: GROUP_ORDER.indexOf(GROUP_OF_KIND[f.kind]), dev: depKind.get(f.package ?? '') === 'dev' ? 1 : 0 };
        });
        for (let i = 1; i < rows.length; i++) {
          const a = rows[i - 1]!;
          const b = rows[i]!;
          expect(a.group).toBeLessThanOrEqual(b.group);
          if (a.group !== b.group) continue;
          const name = (r: typeof a): string => r.f.package ?? '';
          if (a.f.kind !== b.f.kind) {
            // Only group (c) mixes kinds: missing before deprecated.
            expect([a.f.kind, b.f.kind]).toEqual(['missing-dependency', 'deprecated-dependency']);
            continue;
          }
          if (a.f.kind === 'vulnerable-dependency' && SEVERITY[a.f.severity] !== SEVERITY[b.f.severity]) {
            expect(SEVERITY[a.f.severity]).toBeLessThan(SEVERITY[b.f.severity]);
            continue;
          }
          if (a.dev !== b.dev) {
            expect(a.dev).toBeLessThan(b.dev);
            continue;
          }
          expect(name(a) < name(b)).toBe(true);
        }
        if (autopsy.findings.some((f) => f.kind === 'no-tests')) expect(tasks[0]?.findingIds).toEqual(['no-tests:repo']);
      }),
      { numRuns: 200 },
    );
  });

  // Property 6, validates 3.2 to 3.8: task presence matches findings, one task per dependency finding.
  it('Property 6: task presence matches findings', () => {
    fc.assert(
      fc.property(kitInputArb, ({ autopsy, options }) => {
        const tasks = parseTasks(buildKit(autopsy, options)[TASKS] as string);
        const cited = tasks.flatMap((t) => t.findingIds);
        expect(tasks.length).toBe(autopsy.findings.length);
        for (const kind of ['no-tests', 'runtime-eol', 'dead-ci', 'no-lockfile'] as const) {
          const has = autopsy.findings.some((f) => f.kind === kind);
          expect(cited.includes(`${kind}:repo`)).toBe(has);
        }
        for (const f of autopsy.findings.filter((x) => x.package !== undefined)) {
          expect(cited.filter((id) => id === f.id)).toHaveLength(1);
        }
        // Property 3, validates 3.10: no finding is left without a task.
        for (const f of autopsy.findings) expect(cited).toContain(f.id);
      }),
      { numRuns: 200 },
    );
  });
});
