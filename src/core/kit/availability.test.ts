import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { describeUnknown, kitAvailability } from './availability.js';
import { evidenceArb } from '../test-arbitraries.js';
import { diagnose } from '../diagnose.js';
import { UNKNOWN_SECTIONS } from '../types.js';
import { emptyAutopsy } from './test-autopsies.js';

describe('kitAvailability', () => {
  it('uses plain names for every section', () => {
    expect(describeUnknown(UNKNOWN_SECTIONS)).toEqual(['the npm registry', 'OSV.dev', 'endoflife.date', 'the repository file list']);
  });

  it('is ready without unknown sections', () => {
    expect(kitAvailability(emptyAutopsy())).toEqual({ status: 'ready' });
  });

  // Property 10, validates 9.1, 9.2 and 9.5: ready iff nothing is unknown; otherwise lists exactly those sections.
  it('Property 10: availability gate', () => {
    fc.assert(
      fc.property(evidenceArb, (evidence) => {
        const autopsy = diagnose(evidence, new Date('2026-06-01T00:00:00Z'));
        const availability = kitAvailability(autopsy);
        if (autopsy.unknownSections.length === 0) {
          expect(availability).toEqual({ status: 'ready' });
        } else {
          expect(availability).toEqual({ status: 'needs-confirmation', unknown: autopsy.unknownSections });
          expect(describeUnknown(autopsy.unknownSections)).toHaveLength(autopsy.unknownSections.length);
        }
      }),
      { numRuns: 200 },
    );
  });
});
