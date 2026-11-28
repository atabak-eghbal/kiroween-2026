import { describe, expect, it } from 'vitest';
import { baseEvidence, ctxFor, resolved } from '../test-evidence.js';
import { detect } from './missing-dependency.js';

describe('missing-dependency', () => {
  it('reports a critical finding for a package the registry answered 404 for', () => {
    const dep = { name: 'left-padz', range: '^1.0.0', kind: 'prod' as const, status: 'missing' as const };
    const [f] = detect(baseEvidence(), ctxFor([dep, resolved('fine', '1.0.0')]));
    expect(f).toMatchObject({ id: 'missing-dependency:left-padz', severity: 'critical', package: 'left-padz' });
    expect(f?.evidence[0]).toMatchObject({ source: 'npm registry', url: 'https://www.npmjs.com/package/left-padz' });
  });
  it('does not report unknown dependencies', () => {
    const dep = { name: 'x', range: '1', kind: 'prod' as const, status: 'unknown' as const };
    expect(detect(baseEvidence(), ctxFor([dep]))).toEqual([]);
  });
});
