import { describe, expect, it } from 'vitest';
import { agePenaltyFor, scoreFindings, verdictFor } from './score.js';
import type { Finding, FindingKind, Severity } from './types.js';

const f = (kind: FindingKind, severity: Severity, pkg?: string): Finding => ({
  id: `${kind}:${pkg ?? 'repo'}`,
  kind,
  severity,
  title: 't',
  ...(pkg === undefined ? {} : { package: pkg }),
  evidence: [{ label: 'l', value: 'v', source: 'GitHub', url: 'https://github.com/a/b' }],
  deduction: 0,
});

describe('scoreFindings', () => {
  it('scores a repository with no findings at 100 minus the age penalty', () => {
    expect(scoreFindings([], 0)).toMatchObject({ score: 100, agePenalty: 0, verdict: 'Sleeping' });
    expect(scoreFindings([], 3 * 365)).toMatchObject({ score: 91, agePenalty: 9 });
  });
  it('deducts 20, 8 and 3 points by severity', () => {
    const r = scoreFindings([f('missing-dependency', 'critical', 'a'), f('runtime-eol', 'major'), f('no-tests', 'minor')], 0);
    expect(r.findings.map((x) => x.deduction)).toEqual([20, 8, 3]);
    expect(r.score).toBe(69);
  });
  it('caps a kind and splits the cap so deductions still add up', () => {
    const r = scoreFindings(
      [f('missing-dependency', 'critical', 'a'), f('missing-dependency', 'critical', 'b'), f('missing-dependency', 'critical', 'c')],
      0,
    );
    expect(r.findings.map((x) => x.deduction)).toEqual([20, 20, 0]);
    expect(r.score).toBe(60);
  });
  it('caps obsolete-node-floor at 5 points', () => {
    const r = scoreFindings([f('obsolete-node-floor', 'minor', 'a'), f('obsolete-node-floor', 'minor', 'b')], 0);
    expect(r.findings.map((x) => x.deduction)).toEqual([3, 2]);
  });
  it('caps the cap partially on the finding that crosses it', () => {
    const r = scoreFindings([f('no-lockfile', 'critical'), f('no-lockfile', 'minor')], 0);
    expect(r.findings.map((x) => x.deduction)).toEqual([5, 0]);
  });
  it('floors the score at 0', () => {
    const many = (['missing-dependency', 'deprecated-dependency', 'vulnerable-dependency', 'majors-behind', 'runtime-eol'] as const).flatMap(
      (k) => [f(k, 'critical', 'a'), f(k, 'critical', 'b'), f(k, 'critical', 'c')],
    );
    expect(scoreFindings(many, 20 * 365)).toMatchObject({ score: 0, verdict: 'Fossilized' });
  });
  it('does not mutate its input', () => {
    const input = [f('no-tests', 'minor')];
    scoreFindings(input, 0);
    expect(input[0]?.deduction).toBe(0);
  });
});

describe('agePenaltyFor', () => {
  it.each([[0, 0], [364, 0], [365, 3], [730, 6], [5 * 365, 15], [50 * 365, 15], [-10, 0]])('%i days -> %i', (days, penalty) => {
    expect(agePenaltyFor(days)).toBe(penalty);
  });
});

describe('verdictFor', () => {
  it.each([[100, 'Sleeping'], [75, 'Sleeping'], [74, 'Dead'], [45, 'Dead'], [44, 'Long dead'], [15, 'Long dead'], [14, 'Fossilized'], [0, 'Fossilized']])(
    'score %i is %s',
    (score, verdict) => expect(verdictFor(score)).toBe(verdict),
  );
});
