import { describe, expect, it } from 'vitest';
import { AutopsySchema } from '../core/types.js';
import { RESURRECTIONS } from './resurrections.js';

const expectedFiles = import.meta.glob<unknown>('../../fixtures/expected/*.json', { eager: true, import: 'default' });
const evidenceFiles = import.meta.glob<unknown>('../../fixtures/evidence/*.json', { eager: true, import: 'default' });
const expectedFor = (key: string): unknown => expectedFiles[`../../fixtures/expected/${key}.json`];

// Property 4, validates 4.2, 4.3, 4.4, 4.5
describe('recorded resurrections agree with the autopsy fixtures', () => {
  it('loads at least one resurrection', () => {
    expect(RESURRECTIONS.length).toBeGreaterThan(0);
  });

  for (const r of RESURRECTIONS) {
    describe(r.repo, () => {
      it('has an evidence snapshot and an expected autopsy', () => {
        expect(r.autopsy.snapshot).toBe(`fixtures/evidence/${r.key}.json`);
        expect(evidenceFiles[`../../${r.autopsy.snapshot}`]).toBeDefined();
        expect(expectedFor(r.key)).toBeDefined();
      });

      it('has the score, verdict and findings count of the expected autopsy', () => {
        const expected = AutopsySchema.parse(expectedFor(r.key));
        expect(`${expected.repo.owner}/${expected.repo.name}`).toBe(r.repo);
        expect(r.autopsy.score).toBe(expected.score);
        expect(r.autopsy.verdict).toBe(expected.verdict);
        expect(r.autopsy.findings).toBe(expected.findings.length);
      });

      it('has testsAfter equal to the passing count', () => {
        expect(r.revival.testsAfter).toBe(r.after.test.passing);
      });

      it('shows a green after run', () => {
        expect(r.after.install.exitCode).toBe(0);
        expect(r.after.test.exitCode).toBe(0);
        expect(r.after.ciRun.conclusion).toBe('success');
      });
    });
  }
});
