import { describe, expect, it } from 'vitest';
import { baseEvidence, ctxFor } from '../test-evidence.js';
import { detect } from './obsolete-node-floor.js';
import { detect as detectRuntime } from './runtime-eol.js';

const cycles = [
  { cycle: '10', eol: '2021-04-30', released: '2018-04-24' },
  { cycle: '24', eol: '2028-04-30', released: '2025-05-06' },
];
const withEngines = (node: string, nodeCycles: Parameters<typeof baseEvidence>[0] = {}) => {
  const e = baseEvidence({ nodeCycles: cycles, ...nodeCycles });
  return { ...e, packageJson: { ...e.packageJson, engines: { node } } };
};

describe('obsolete-node-floor', () => {
  it('reports >=0.6.0 (kriskowal/q) as a minor obsolete floor, not runtime-eol', () => {
    const e = withEngines('>=0.6.0');
    expect(detectRuntime(e, ctxFor())).toEqual([]);
    const [f] = detect(e, ctxFor());
    expect(f).toMatchObject({ id: 'obsolete-node-floor:repo', kind: 'obsolete-node-floor', severity: 'minor', deduction: 0 });
    expect(f?.title).toBe('The declared minimum, Node 0.6, reached end of life long ago; current Node still satisfies the range.');
    expect(f?.evidence[0]).toMatchObject({ label: 'Declared in engines.node', value: '>=0.6.0', source: 'GitHub' });
    expect(f?.evidence[1]).toMatchObject({ source: 'endoflife.date', url: 'https://endoflife.date/nodejs' });
  });
  it('names the end-of-life date of a listed minimum', () => {
    const [f] = detect(withEngines('>=10'), ctxFor());
    expect(f?.title).toContain('Node 10, reached end of life on 2021-04-30');
  });
  it('reports nothing for a supported minimum, a range no supported release satisfies, or no target', () => {
    expect(detect(withEngines('>=24'), ctxFor())).toEqual([]);
    expect(detect(withEngines('0.10.x'), ctxFor())).toEqual([]);
    expect(detect(withEngines('*'), ctxFor())).toEqual([]);
    expect(detect(baseEvidence({ nvmrc: '0.10', nodeCycles: cycles }), ctxFor())).toEqual([]);
  });
  it('needs the cycle data to know a range allows a supported release', () => {
    expect(detect(withEngines('>=0.6.0', { nodeCycles: { unknown: true } }), ctxFor())).toEqual([]);
  });
});
