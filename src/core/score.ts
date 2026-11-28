import type { Finding, FindingKind, Severity, Verdict } from './types.js';

export const SEVERITY_POINTS: Record<Severity, number> = { critical: 20, major: 8, minor: 3 };

export const KIND_CAPS: Record<FindingKind, number> = {
  'missing-dependency': 40,
  'deprecated-dependency': 30,
  'vulnerable-dependency': 30,
  'majors-behind': 20,
  'runtime-eol': 15,
  'obsolete-node-floor': 5,
  'no-tests': 10,
  'dead-ci': 5,
  'no-lockfile': 5,
};

export const AGE_PENALTY_PER_YEAR = 3;
export const AGE_PENALTY_CAP = 15;
const DAYS_PER_YEAR = 365;

export function agePenaltyFor(ageDays: number): number {
  return Math.min(AGE_PENALTY_CAP, AGE_PENALTY_PER_YEAR * Math.floor(Math.max(0, ageDays) / DAYS_PER_YEAR));
}

export function verdictFor(score: number): Verdict {
  if (score >= 75) return 'Sleeping';
  if (score >= 45) return 'Dead';
  if (score >= 15) return 'Long dead';
  return 'Fossilized';
}

export type Scored = { findings: Finding[]; agePenalty: number; score: number; verdict: Verdict };

/**
 * Assigns each finding its deduction and computes the score. Points are summed per kind and capped; when a cap is
 * hit, findings earlier in the given order keep their full points and later ones get what is left, so the shown
 * deductions add up exactly to the capped total.
 */
export function scoreFindings(findings: readonly Finding[], ageDays: number): Scored {
  const remaining: Record<FindingKind, number> = { ...KIND_CAPS };
  const scored = findings.map((f) => {
    const deduction = Math.min(SEVERITY_POINTS[f.severity], remaining[f.kind]);
    remaining[f.kind] -= deduction;
    return { ...f, deduction };
  });
  const total = scored.reduce((sum, f) => sum + f.deduction, 0);
  const agePenalty = agePenaltyFor(ageDays);
  const score = Math.max(0, 100 - total - agePenalty);
  return { findings: scored, agePenalty, score, verdict: verdictFor(score) };
}
