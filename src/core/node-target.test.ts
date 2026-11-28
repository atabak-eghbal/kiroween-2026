import { describe, expect, it } from 'vitest';
import { nodeTarget } from './node-target.js';
import { baseEvidence } from './test-evidence.js';

const withNode = (parts: { engine?: string; nvmrc?: string | null; travis?: string[] }) => {
  const e = baseEvidence({ nvmrc: parts.nvmrc ?? null, travisNodeVersions: parts.travis ?? [] });
  return { ...e, packageJson: { ...e.packageJson, ...(parts.engine === undefined ? {} : { engines: { node: parts.engine } }) } };
};

describe('nodeTarget', () => {
  it('uses the minimum version engines.node allows', () => {
    expect(nodeTarget(withNode({ engine: '>=10.13 <15' }))).toMatchObject({ source: 'engines.node', major: 10, cycle: '10' });
  });
  it('prefers engines.node over .nvmrc and .travis.yml', () => {
    expect(nodeTarget(withNode({ engine: '^14', nvmrc: '8', travis: ['6'] }))?.major).toBe(14);
  });
  it('falls back to .nvmrc, stripping a leading v', () => {
    expect(nodeTarget(withNode({ nvmrc: 'v12.4.0\n' }))).toMatchObject({ source: '.nvmrc', major: 12, declared: 'v12.4.0' });
  });
  it('falls back to the lowest .travis.yml version, ignoring aliases', () => {
    expect(nodeTarget(withNode({ travis: ['node', '8', 'stable', '6', '10'] }))).toMatchObject({ source: '.travis.yml', major: 6 });
  });
  it('maps Node 0.x to a two-part cycle', () => {
    expect(nodeTarget(withNode({ travis: ['0.12'] }))?.cycle).toBe('0.12');
    expect(nodeTarget(withNode({ engine: '>=0.10' }))?.cycle).toBe('0.10');
  });
  it('flags an engines.node that allows every version as unconstrained', () => {
    expect(nodeTarget(withNode({ engine: '*' }))?.unconstrained).toBe(true);
    expect(nodeTarget(withNode({ engine: '>=0.6.0' }))?.unconstrained).toBe(false);
  });
  it('skips an unreadable engines.node and an alias .nvmrc', () => {
    expect(nodeTarget(withNode({ engine: 'not a range', nvmrc: 'lts/*', travis: ['4'] }))).toMatchObject({ source: '.travis.yml', major: 4 });
  });
  it('returns null when nothing is declared', () => {
    expect(nodeTarget(withNode({}))).toBeNull();
  });
});
