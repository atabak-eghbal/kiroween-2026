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
    expect(f?.evidence.map((i) => i.source)).toEqual(['GitHub', 'endoflife.date']);
  });
  it('treats an end-of-life date before now as past, even this year', () => {
    expect(detect(baseEvidence({ nvmrc: '20', nodeCycles: cycles }), ctxFor())).toHaveLength(1);
  });
  it('reports nothing for a supported release, a never-ending cycle or an unknown cycle', () => {
    expect(detect(baseEvidence({ nvmrc: '24', nodeCycles: cycles }), ctxFor())).toEqual([]);
    expect(detect(baseEvidence({ nvmrc: '99', nodeCycles: cycles }), ctxFor())).toEqual([]);
    expect(detect(baseEvidence({ nvmrc: '3', nodeCycles: cycles }), ctxFor())).toEqual([]);
  });
  it('reports nothing when endoflife.date data is unknown or no target is declared', () => {
    expect(detect(baseEvidence({ nvmrc: '10', nodeCycles: { unknown: true } }), ctxFor())).toEqual([]);
    expect(detect(baseEvidence({ nodeCycles: cycles }), ctxFor())).toEqual([]);
  });
});
