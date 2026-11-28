import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Evidence } from '../types.js';
import { baseEvidence, ctxFor } from '../test-evidence.js';
import { detect } from './runtime-eol.js';

const cyclesArb: fc.Arbitrary<Evidence['nodeCycles']> = fc.oneof(
  fc.constant<Evidence['nodeCycles']>({ unknown: true }),
  fc.constant<Evidence['nodeCycles']>([]),
  fc.constant<Evidence['nodeCycles']>([{ cycle: '4', eol: '2018-04-30', released: '2015-09-08' }]),
);

describe('runtime-eol properties', () => {
  // Property 11, validates 4.1: a declared Node target below 4 is end of life, whatever the cycle data says, and the
  // evidence names the declared target and links endoflife.date.
  it('Property 11: any declared target below Node 4 is end of life', () => {
    const below4 = fc.oneof(
      fc.tuple(fc.constant(0), fc.integer({ min: 1, max: 12 }), fc.nat(20)),
      fc.tuple(fc.integer({ min: 1, max: 3 }), fc.nat(9), fc.nat(20)),
    );
    // `.nvmrc` and `.travis.yml` hold a plain version, optionally with a leading v.
    const decorate = fc.constantFrom((v: string) => v, (v: string) => `v${v}`);
    fc.assert(
      fc.property(below4, decorate, cyclesArb, fc.constantFrom('engines.node', '.nvmrc', '.travis.yml'), ([major, minor, patch], deco, nodeCycles, where) => {
        const version = `${major}.${minor}.${patch}`;
        const declared = where === 'engines.node' ? `>=${version}` : deco(version);
        const base = baseEvidence({ nodeCycles, ...(where === '.nvmrc' ? { nvmrc: declared } : {}), ...(where === '.travis.yml' ? { travisNodeVersions: [declared] } : {}) });
        const evidence = where === 'engines.node' ? { ...base, packageJson: { ...base.packageJson, engines: { node: declared } } } : base;
        const findings = detect(evidence, ctxFor());
        expect(findings).toHaveLength(1);
        const [f] = findings;
        expect(f?.kind).toBe('runtime-eol');
        expect(f?.evidence[0]?.value).toBe(declared);
        expect(f?.evidence[0]?.label).toBe(`Declared in ${where}`);
        expect(f?.evidence.some((e) => e.url === 'https://endoflife.date/nodejs' && e.source === 'endoflife.date')).toBe(true);
      }),
      { numRuns: 200 },
    );
  });

  // Property 11 (boundary), validates 4.1: Node 4 and later are never reported without cycle data that says so.
  it('Property 11: targets of Node 4 or later need a past end-of-life date from endoflife.date', () => {
    fc.assert(
      fc.property(fc.integer({ min: 4, max: 60 }), (major) => {
        const evidence = baseEvidence({ nvmrc: String(major), nodeCycles: { unknown: true } });
        expect(detect(evidence, ctxFor())).toEqual([]);
        const live = baseEvidence({ nvmrc: String(major), nodeCycles: [{ cycle: String(major), eol: false, released: '2015-01-01' }] });
        expect(detect(live, ctxFor())).toEqual([]);
      }),
      { numRuns: 200 },
    );
  });

  it('is deterministic', () => {
    const e = baseEvidence({ nvmrc: '0.10' });
    expect(detect(e, ctxFor())).toEqual(detect(e, ctxFor()));
  });
});
