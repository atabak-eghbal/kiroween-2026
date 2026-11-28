import { describe, expect, it } from 'vitest';
import { baseEvidence, ctxFor } from '../test-evidence.js';
import { detect } from './runtime-eol.js';

const cycles = [
  { cycle: '10', eol: '2021-04-30', released: '2018-04-24' },
  { cycle: '20', eol: '2026-04-30', released: '2023-04-18' },
  { cycle: '24', eol: '2028-04-30', released: '2025-05-06' },
  { cycle: '99', eol: false as const, released: '2030-01-01' },
];

describe('runtime-eol', () => {
  it('reports a major finding when the declared Node release is past end of life', () => {
    const e = baseEvidence({ nvmrc: '10', nodeCycles: cycles });
    const [f] = detect(e, ctxFor());
    expect(f).toMatchObject({ id: 'runtime-eol:repo', kind: 'runtime-eol', severity: 'major', deduction: 0 });
    expect(f?.title).toContain('2021-04-30');
    expect(f?.evidence.map((i) => i.source)).toEqual(['GitHub', 'endoflife.date', 'endoflife.date']);
    expect(f?.evidence[2]).toMatchObject({ label: 'Supported Node.js release lines', value: '24, 99' });
  });
  it('treats an end-of-life date before now as past, even this year', () => {
    expect(detect(baseEvidence({ nvmrc: '20', nodeCycles: cycles }), ctxFor())).toHaveLength(1);
  });
  it('reports nothing for a supported release, a never-ending cycle or an unknown cycle', () => {
    expect(detect(baseEvidence({ nvmrc: '24', nodeCycles: cycles }), ctxFor())).toEqual([]);
    expect(detect(baseEvidence({ nvmrc: '99', nodeCycles: cycles }), ctxFor())).toEqual([]);
    expect(detect(baseEvidence({ nvmrc: '4', nodeCycles: cycles }), ctxFor())).toEqual([]); // 4 is listed, but not in these cycles
  });
  it('reports nothing when endoflife.date data is unknown or no target is declared', () => {
    expect(detect(baseEvidence({ nvmrc: '10', nodeCycles: { unknown: true } }), ctxFor())).toEqual([]);
    expect(detect(baseEvidence({ nodeCycles: cycles }), ctxFor())).toEqual([]);
  });

  describe('Node targets below 4 (endoflife.date does not list them)', () => {
    const withEngines = (node: string, nodeCycles: Parameters<typeof baseEvidence>[0] = {}) => {
      const e = baseEvidence({ nodeCycles: cycles, ...nodeCycles });
      return { ...e, packageJson: { ...e.packageJson, engines: { node } } };
    };

    it('treats a 0.10.x range as end of life and names the declared target', () => {
      const [f] = detect(withEngines('0.10.x'), ctxFor());
      expect(f).toMatchObject({ id: 'runtime-eol:repo', kind: 'runtime-eol', severity: 'major', deduction: 0 });
      expect(f?.title).toContain('Node.js 0.10');
      expect(f?.evidence[0]).toMatchObject({ label: 'Declared in engines.node', value: '0.10.x', source: 'GitHub' });
      expect(f?.evidence[1]).toMatchObject({ source: 'endoflife.date', url: 'https://endoflife.date/nodejs' });
    });
    it('does not report >=0.6.0 (kriskowal/q): current Node satisfies it, so it is only an obsolete floor', () => {
      expect(detect(withEngines('>=0.6.0'), ctxFor())).toEqual([]);
    });
    it('covers .nvmrc and .travis.yml targets and io.js 1-3', () => {
      expect(detect(baseEvidence({ travisNodeVersions: ['0.10', '0.12'], nodeCycles: cycles }), ctxFor())).toHaveLength(1);
      expect(detect(baseEvidence({ travisNodeVersions: ['0.10', 'node'], nodeCycles: cycles }), ctxFor())).toEqual([]);
      expect(detect(baseEvidence({ travisNodeVersions: ['0.10', '24'], nodeCycles: cycles }), ctxFor())).toEqual([]);
      expect(detect(baseEvidence({ nvmrc: 'v0.10.48', nodeCycles: cycles }), ctxFor())).toHaveLength(1);
      expect(detect(baseEvidence({ nvmrc: '3', nodeCycles: cycles }), ctxFor())).toHaveLength(1);
      expect(detect(withEngines('^1.8'), ctxFor())).toHaveLength(1);
    });
    it('does not need the endoflife.date data when the range allows nothing from Node 4 on', () => {
      expect(detect(withEngines('0.10.x', { nodeCycles: { unknown: true } }), ctxFor())).toHaveLength(1);
      expect(detect(withEngines('>=0.6.0', { nodeCycles: { unknown: true } }), ctxFor())).toEqual([]);
    });
    it('stops at Node 4: the boundary uses the cycle data', () => {
      const supported = { cycle: '24', eol: '2028-04-30', released: '2025-05-06' };
      expect(detect(withEngines('4.x', { nodeCycles: [{ cycle: '4', eol: '2018-04-30', released: '2015-09-08' }, supported] }), ctxFor())).toHaveLength(1);
      expect(detect(withEngines('4.x', { nodeCycles: [{ cycle: '4', eol: false, released: '2015-09-08' }, supported] }), ctxFor())).toEqual([]);
    });
    it('reports a range that excludes every supported release, such as >=10 <15', () => {
      expect(detect(withEngines('>=10 <15'), ctxFor())).toHaveLength(1);
      expect(detect(withEngines('>=10 <25'), ctxFor())).toEqual([]);
    });
    it('ignores an engines.node that allows every version', () => {
      for (const any of ['*', '>=0', '>=0.0.0', '']) expect(detect(withEngines(any), ctxFor())).toEqual([]);
    });
  });
});
