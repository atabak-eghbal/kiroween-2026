import { describe, expect, it } from 'vitest';
import { baseEvidence } from '../test-evidence.js';
import { detect } from './dead-ci.js';

const tree = (paths: string[], truncated = false) => baseEvidence({ tree: { paths, truncated } });

describe('dead-ci', () => {
  it('reports a minor finding for .travis.yml without workflows', () => {
    const [f] = detect(tree(['.travis.yml', 'package.json']));
    expect(f).toMatchObject({ id: 'dead-ci:repo', severity: 'minor' });
    expect(f?.title).toContain('2021');
  });
  it('reports nothing when GitHub workflows exist or there is no .travis.yml', () => {
    expect(detect(tree(['.travis.yml', '.github/workflows/ci.yml']))).toEqual([]);
    expect(detect(tree(['package.json']))).toEqual([]);
  });
  it('reports nothing for a truncated tree', () => {
    expect(detect(tree(['.travis.yml'], true))).toEqual([]);
  });
});
