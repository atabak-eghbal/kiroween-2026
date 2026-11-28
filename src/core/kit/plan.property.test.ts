import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildKit } from './build-kit.js';
import { GROUP_ORDER } from './plan.js';
import { kitInputArb } from '../test-arbitraries.js';
import type { Autopsy, Finding } from '../types.js';
import { parseTasks, requirementNumbers } from './test-helpers.js';

const TASKS = '.kiro/specs/revival/tasks.md';
const REQUIREMENTS = '.kiro/specs/revival/requirements.md';
// `no-tests` has no task of its own: the baseline task cites it.
const GROUP_OF_KIND = {
  'runtime-eol': 'runtime',
  'obsolete-node-floor': 'floor',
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
  // Property 4, validates 3.9 and 3.13: every task but the baseline cites an existing finding; all cite an existing requirement.
  it('Property 4: every task cites an existing finding and requirement, except the baseline', () => {
    fc.assert(
      fc.property(kitInputArb, ({ autopsy, options }) => {
        const kit = buildKit(autopsy, options);
        const requirements = requirementNumbers(kit[REQUIREMENTS] as string);
        const tasks = parseTasks(kit[TASKS] as string);
        expect(tasks.filter((t) => t.findingIds.length === 0 && t.n !== 1)).toEqual([]);
        expect(tasks[0]?.findingIds).toEqual(autopsy.findings.some((f) => f.kind === 'no-tests') ? ['no-tests:repo'] : []);
        for (const task of tasks) {
          if (task.n !== 1) expect(task.findingIds.length).toBeGreaterThan(0);
          for (const id of task.findingIds) expect(autopsy.findings.map((f) => f.id)).toContain(id);
          expect(task.requirements.length).toBeGreaterThan(0);
          for (const r of task.requirements) expect(requirements).toContain(r);
        }
      }),
      { numRuns: 200 },
    );
  });

  // Property 5, validates 3.1, 3.4, 3.5 and 3.6: group order, and the order inside groups (c), (d) and (e).
  it('Property 5: task order respects the rule', () => {
    fc.assert(
      fc.property(kitInputArb, ({ autopsy, options }) => {
        const all = parseTasks(buildKit(autopsy, options)[TASKS] as string);
        expect(all.map((t) => t.n)).toEqual(all.map((_, i) => i + 1));
        const tasks = all.slice(1); // task 1 is the baseline (Property 16)
        const depKind = new Map(autopsy.dependencies.map((d) => [d.name, d.kind]));
        const rows = tasks.map((t) => {
          const f = findingsOf(autopsy, t.findingIds)[0] as Finding;
          return { f, group: GROUP_ORDER.indexOf(GROUP_OF_KIND[f.kind as keyof typeof GROUP_OF_KIND]), dev: depKind.get(f.package ?? '') === 'dev' ? 1 : 0 };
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
        expect(tasks.every((t) => !t.findingIds.includes('no-tests:repo'))).toBe(true);
      }),
      { numRuns: 200 },
    );
  });

  // Property 6, validates 3.2 to 3.8 and 3.13 (the baseline cites no-tests, which has no task of its own): task presence matches findings, one task per dependency finding.
  it('Property 6: task presence matches findings', () => {
    fc.assert(
      fc.property(kitInputArb, ({ autopsy, options }) => {
        const tasks = parseTasks(buildKit(autopsy, options)[TASKS] as string);
        const cited = tasks.flatMap((t) => t.findingIds);
        expect(tasks.length).toBe(autopsy.findings.filter((f) => f.kind !== 'no-tests').length + 1);
        for (const kind of ['no-tests', 'runtime-eol', 'obsolete-node-floor', 'dead-ci', 'no-lockfile'] as const) {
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

  // Property 16, validates 3.13 and 5.2: the baseline task is always first and the policy exempts it from the strict rules.
  it('Property 16: the baseline task is always first', () => {
    fc.assert(
      fc.property(kitInputArb, ({ autopsy, options }) => {
        const kit = buildKit(autopsy, options);
        const tasks = parseTasks(kit[TASKS] as string);
        expect(tasks[0]?.title).toBe('Get the patient breathing: establish a green baseline');
        expect(tasks[0]?.requirements).toEqual([1]);
        expect(tasks[0]?.text).toContain('Do not delete, skip or weaken any test');
        expect(tasks.filter((t) => t.title === tasks[0]?.title)).toHaveLength(1);
        // Only the baseline may lack a findings line, or list just the no-tests finding it covers.
        expect(tasks.filter((t) => !/^ {2}- _Findings: /m.test(t.text)).map((t) => t.n)).toEqual(
          autopsy.findings.some((f) => f.kind === 'no-tests') ? [] : [1],
        );
        expect((kit[REQUIREMENTS] as string).split('\n')).toContain('## Requirement 1: The repository has a green baseline on Node.js 24'.replace('24', String(options?.targetNode ?? 24)));
        const policy = kit['.kiro/steering/revival-policy.md'] as string;
        expect(policy).toContain('Until that task is done, the rules "one major');
        expect(policy).toContain('do not apply');
        expect(policy).toContain('both rules apply strictly');
        expect(policy).toContain('baseline test count');
      }),
      { numRuns: 200 },
    );
  });
});
