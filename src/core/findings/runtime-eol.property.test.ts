import fc from 'fast-check';
import * as semver from 'semver';
import { describe, expect, it } from 'vitest';
import { parseVersionText, supportedCycles } from '../node-target.js';
import type { Evidence } from '../types.js';
import { baseEvidence, ctxFor } from '../test-evidence.js';
import { detect as detectFloor } from './obsolete-node-floor.js';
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
        // The range is bounded below 4 so that no supported release satisfies it.
        const declared = where === 'engines.node' ? `>=${version} <4` : deco(version);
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

describe('runtime-eol and obsolete-node-floor properties', () => {
  const cycles = [
    { cycle: '20', eol: '2026-04-30', released: '2023-04-18' },
    { cycle: '22', eol: '2027-04-30', released: '2024-04-24' },
    { cycle: '24', eol: '2028-04-30', released: '2025-05-06' },
    { cycle: '4', eol: '2018-04-30', released: '2015-09-08' },
    { cycle: '10', eol: '2021-04-30', released: '2018-04-24' },
  ];
  const cyclesOrUnknown = fc.oneof(fc.constant<Evidence['nodeCycles']>(cycles), fc.constant<Evidence['nodeCycles']>({ unknown: true }), fc.constant<Evidence['nodeCycles']>([]));
  const version = fc.tuple(fc.nat(30), fc.nat(9)).map(([a, b]) => `${a}.${b}.0`);
  const rangeArb = fc.oneof(
    version.map((v) => `>=${v}`),
    version.map((v) => `^${v}`),
    fc.tuple(version, version).map(([a, b]) => `>=${a} <${b}`),
    fc.tuple(fc.nat(30), fc.nat(9)).map(([a, b]) => `${a}.${b}.x`),
    fc.constantFrom('*', '>=0', '<5', '>=10 <15'),
  );
  const evidenceArb = fc.tuple(rangeArb, cyclesOrUnknown, fc.constantFrom('engines.node', '.nvmrc')).map(([range, nodeCycles, where]) => {
    const base = baseEvidence({ nodeCycles, ...(where === '.nvmrc' ? { nvmrc: range.replace(/[^0-9.]/g, '').replace(/\.$/, '') || null } : {}) });
    return { evidence: where === 'engines.node' ? { ...base, packageJson: { ...base.packageJson, engines: { node: range } } } : base, range, where };
  });

  // Validates 4.1 and 4.1a: the two kinds are exclusive, and runtime-eol means no supported release line satisfies the target.
  it('Property 11a: never both kinds, and runtime-eol implies no supported cycle satisfies the target', () => {
    fc.assert(
      fc.property(evidenceArb, ({ evidence, range, where }) => {
        const ctx = ctxFor();
        const runtime = detect(evidence, ctx);
        const floor = detectFloor(evidence, ctx);
        expect(runtime.length + floor.length).toBeLessThanOrEqual(1);
        if (runtime.length === 1 && Array.isArray(evidence.nodeCycles)) {
          const supported = supportedCycles(evidence.nodeCycles, ctx.now) ?? [];
          for (const cycle of supported) {
            if (where === 'engines.node') expect(semver.intersects(range, `${cycle}.x`)).toBe(false);
            else expect(String(parseVersionText(evidence.nvmrc ?? '')?.major)).not.toBe(cycle);
          }
        }
      }),
      { numRuns: 500 },
    );
  });
});
