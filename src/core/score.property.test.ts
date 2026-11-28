import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { scoreFindings, verdictFor } from './score.js';
import { findingArb } from './test-arbitraries.js';

const ageArb = fc.integer({ min: 0, max: 40 * 365 });

describe('score properties', () => {
  // Property 5, validates 5.1: the score stays in [0, 100] and adding a finding never raises it.
  it('Property 5: score is bounded and monotonic', () => {
    fc.assert(
      fc.property(fc.array(findingArb, { maxLength: 30 }), findingArb, ageArb, (findings, extra, age) => {
        const before = scoreFindings(findings, age).score;
        const after = scoreFindings([...findings, extra], age).score;
        expect(before).toBeGreaterThanOrEqual(0);
        expect(before).toBeLessThanOrEqual(100);
        expect(after).toBeLessThanOrEqual(before);
      }),
      { numRuns: 200 },
    );
  });

  // Property 7, validates 5.2: the verdict is the band containing the score.
  it('Property 7: verdict matches its band', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100 }), (score) => {
        const expected = score >= 75 ? 'Sleeping' : score >= 45 ? 'Dead' : score >= 15 ? 'Long dead' : 'Fossilized';
        expect(verdictFor(score)).toBe(expected);
      }),
      { numRuns: 200 },
    );
  });

  // Property 7, validates 5.2: the verdict on a scored result agrees with its own score.
  it('Property 7: scoreFindings returns the verdict for its score', () => {
    fc.assert(
      fc.property(fc.array(findingArb, { maxLength: 30 }), ageArb, (findings, age) => {
        const r = scoreFindings(findings, age);
        expect(r.verdict).toBe(verdictFor(r.score));
      }),
      { numRuns: 200 },
    );
  });
});
