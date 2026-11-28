import { describe, expect, it } from 'vitest';
import { baseEvidence } from '../test-evidence.js';
import type { Evidence } from '../types.js';
import { detect } from './no-tests.js';

const withScripts = (scripts?: Record<string, string>): Evidence => {
  const e = baseEvidence();
  const { name, dependencies, devDependencies } = e.packageJson;
  const base = { ...(name === undefined ? {} : { name }), dependencies, devDependencies };
  return { ...e, packageJson: scripts === undefined ? base : { ...base, scripts } };
};

describe('no-tests', () => {
  it('reports a missing test script', () => {
    expect(detect(withScripts())[0]).toMatchObject({ id: 'no-tests:repo', severity: 'minor' });
    expect(detect(withScripts({ build: 'tsc' }))).toHaveLength(1);
  });
  it('reports the npm default placeholder and an empty script', () => {
    expect(detect(withScripts({ test: 'echo "Error: no test specified" && exit 1' }))).toHaveLength(1);
    expect(detect(withScripts({ test: '  ' }))).toHaveLength(1);
  });
  it('reports nothing for a real test script', () => {
    expect(detect(withScripts({ test: 'mocha' }))).toEqual([]);
  });
});
