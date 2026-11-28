import { describe, expect, it } from 'vitest';
import { baseEvidence, ctxFor, facts, resolved } from '../test-evidence.js';
import { detect } from './deprecated-dependency.js';

const T = '2018-01-01T00:00:00.000Z';

describe('deprecated-dependency', () => {
  it('is major and quotes the message when only the resolved version is deprecated', () => {
    const e = baseEvidence({ packages: { request: facts({ '2.88.0': { published: T, deprecated: 'request has been deprecated' }, '2.89.0': T }, '2.89.0') } });
    const [f] = detect(e, ctxFor([resolved('request', '2.88.0')]));
    expect(f).toMatchObject({ id: 'deprecated-dependency:request', severity: 'major', package: 'request' });
    expect(f?.evidence[0]).toMatchObject({ value: 'request has been deprecated', source: 'npm registry' });
  });
  it('is critical when the latest version is deprecated too', () => {
    const d = { published: T, deprecated: 'gone' };
    const e = baseEvidence({ packages: { request: facts({ '2.88.0': d, '2.89.0': d }, '2.89.0') } });
    const [f] = detect(e, ctxFor([resolved('request', '2.88.0')]));
    expect(f?.severity).toBe('critical');
    expect(f?.evidence).toHaveLength(3); // both messages and the version analyzed
  });
  it('ignores healthy, unresolved and unfetched dependencies', () => {
    const e = baseEvidence({ packages: { ok: facts({ '1.0.0': T }, '1.0.0') } });
    expect(detect(e, ctxFor([resolved('ok', '1.0.0'), resolved('nope', '1.0.0'), { name: 'g', range: 'github:a/b', kind: 'prod', status: 'unresolved' }]))).toEqual([]);
  });
  it('looks up the aliased package for npm: aliases', () => {
    const e = baseEvidence({ packages: { real: facts({ '1.0.0': { published: T, deprecated: 'old' } }, '1.0.0') } });
    expect(detect(e, ctxFor([resolved('alias', '1.0.0', 'npm:real@^1.0.0')]))).toHaveLength(1);
  });
});
