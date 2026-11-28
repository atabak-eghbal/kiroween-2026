import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { diagnose, MAX_DEPENDENCIES } from './diagnose.js';
import { KIND_CAPS } from './score.js';
import { evidenceArb, reorderEvidence } from './test-arbitraries.js';
import { baseEvidence, NOW } from './test-evidence.js';
import { AutopsySchema, FINDING_KINDS } from './types.js';

describe('diagnose properties', () => {
  // Property 6, validates 5.1: score = max(0, 100 - sum(deductions) - agePenalty), and no kind exceeds its cap.
  it('Property 6: deductions add up to the score', () => {
    fc.assert(
      fc.property(evidenceArb, (evidence) => {
        const a = diagnose(evidence, NOW);
        const total = a.findings.reduce((sum, f) => sum + f.deduction, 0);
        expect(a.score).toBe(Math.max(0, 100 - total - a.agePenalty));
        for (const kind of FINDING_KINDS) {
          const ofKind = a.findings.filter((f) => f.kind === kind).reduce((sum, f) => sum + f.deduction, 0);
          expect(ofKind).toBeLessThanOrEqual(KIND_CAPS[kind]);
        }
      }),
      { numRuns: 200 },
    );
  });

  // Property 8, validates 4.10 and 6.4: insertion order of dependencies and packages does not change the autopsy,
  // and repeating the call gives the same result.
  it('Property 8: deterministic and independent of insertion order', () => {
    fc.assert(
      fc.property(evidenceArb, fc.nat(), (evidence, seed) => {
        const first = diagnose(evidence, NOW);
        expect(diagnose(evidence, NOW)).toEqual(first);
        expect(diagnose(reorderEvidence(evidence, seed), NOW)).toEqual(first);
      }),
      { numRuns: 200 },
    );
  });

  // Property 9, validates 4.9: every finding has evidence with a source name and an https:// URL; findings are
  // sorted by severity, kind, then package; the autopsy validates against its schema (Requirement 6.1).
  it('Property 9: every finding has sourced evidence', () => {
    fc.assert(
      fc.property(evidenceArb, (evidence) => {
        const a = diagnose(evidence, NOW);
        expect(AutopsySchema.safeParse(a).success).toBe(true);
        for (const f of a.findings) {
          expect(f.evidence.length).toBeGreaterThan(0);
          for (const e of f.evidence) {
            expect(e.source).not.toBe('');
            expect(e.url).toMatch(/^https:\/\//);
          }
        }
        const rank = { critical: 0, major: 1, minor: 2 };
        for (let i = 1; i < a.findings.length; i++) {
          const p = a.findings[i - 1]!;
          const c = a.findings[i]!;
          const key = (x: typeof p) => [rank[x.severity], x.kind, x.package ?? ''] as const;
          const [pk, ck] = [key(p), key(c)];
          expect(pk[0] < ck[0] || (pk[0] === ck[0] && (pk[1] < ck[1] || (pk[1] === ck[1] && pk[2] <= ck[2])))).toBe(true);
        }
      }),
      { numRuns: 200 },
    );
  });

  // Property 10, validates 2.2 and 2.3: min(n, 150) dependencies are analyzed, production first, and the rest are
  // counted as skipped.
  it('Property 10: truncation is exact', () => {
    const depsArb = fc.uniqueArray(fc.integer({ min: 0, max: 400 }), { maxLength: 200 }).chain((ids) =>
      fc.array(fc.boolean(), { minLength: ids.length, maxLength: ids.length }).map((isProd) => ({
        prod: ids.filter((_, i) => isProd[i]).map((i) => `pkg-${i}`),
        dev: ids.filter((_, i) => !isProd[i]).map((i) => `pkg-${i}`),
      })),
    );
    fc.assert(
      fc.property(depsArb, ({ prod, dev }) => {
        const base = baseEvidence();
        const evidence = {
          ...base,
          packageJson: {
            ...base.packageJson,
            dependencies: Object.fromEntries(prod.map((n) => [n, '^1.0.0'])),
            devDependencies: Object.fromEntries(dev.map((n) => [n, '^1.0.0'])),
          },
        };
        const n = prod.length + dev.length;
        const a = diagnose(evidence, NOW);
        expect(a.dependencies).toHaveLength(Math.min(n, MAX_DEPENDENCIES));
        expect(a.truncated).toEqual(n > MAX_DEPENDENCIES ? { skipped: n - MAX_DEPENDENCIES } : null);
        const kinds = a.dependencies.map((d) => d.kind);
        expect(kinds).toEqual([...kinds].sort((x, y) => (x === y ? 0 : x === 'prod' ? -1 : 1)));
        expect(a.dependencies.filter((d) => d.kind === 'prod')).toHaveLength(Math.min(prod.length, MAX_DEPENDENCIES));
      }),
      { numRuns: 200 },
    );
  });

  // Supports Properties 6-9: the arbitrary must reach every detector, or those properties pass vacuously.
  it('the evidence arbitrary produces every finding kind', () => {
    const seen = new Set<string>();
    for (const evidence of fc.sample(evidenceArb, { numRuns: 400, seed: 42 })) {
      for (const f of diagnose(evidence, NOW).findings) seen.add(f.kind);
    }
    expect([...seen].sort()).toEqual([...FINDING_KINDS].sort());
  });
});
