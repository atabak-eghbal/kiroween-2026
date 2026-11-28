import { describe, expect, it } from 'vitest';
import { baseEvidence } from '../test-evidence.js';
import { detect } from './no-lockfile.js';

const tree = (paths: string[], truncated = false) => baseEvidence({ tree: { paths, truncated } });

describe('no-lockfile', () => {
  it('reports a minor finding when no lockfile is present', () => {
    expect(detect(tree(['package.json']))[0]).toMatchObject({ id: 'no-lockfile:repo', severity: 'minor' });
  });
  it.each(['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'npm-shrinkwrap.json'])('accepts %s', (lock) => {
    expect(detect(tree(['package.json', lock]))).toEqual([]);
  });
  it('does not count a lockfile in a subfolder', () => {
    expect(detect(tree(['test/fixtures/yarn.lock']))).toHaveLength(1);
  });
  it('reports nothing for a truncated tree', () => {
    expect(detect(tree(['package.json'], true))).toEqual([]);
  });
});
