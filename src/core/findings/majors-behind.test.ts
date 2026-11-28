import { describe, expect, it } from 'vitest';
import { baseEvidence, ctxFor, facts, resolved } from '../test-evidence.js';
import { detect } from './majors-behind.js';

const T = '2018-01-01T00:00:00.000Z';
const run = (version: string, latest: string) =>
  detect(baseEvidence({ packages: { p: facts({ [version]: T, [latest]: T }, latest) } }), ctxFor([resolved('p', version)]));

describe('majors-behind', () => {
  it.each([
    ['1.2.0', '2.0.0', 'minor', 1],
    ['1.2.0', '3.1.0', 'minor', 2],
    ['1.2.0', '4.0.0', 'major', 3],
    ['0.5.0', '12.0.0', 'major', 12],
  ])('%s -> %s is %s', (version, latest, severity, behind) => {
    const [f] = run(version, latest);
    expect(f?.severity).toBe(severity);
    expect(f?.title).toContain(`${behind} major`);
  });
  it('reports nothing when on the latest major, or when latest is older', () => {
    expect(run('2.1.0', '2.9.0')).toEqual([]);
    expect(run('3.0.0', '2.0.0')).toEqual([]);
  });
  it('cites both versions with npm links', () => {
    expect(run('1.0.0', '2.0.0')[0]?.evidence.map((i) => i.url)).toEqual([
      'https://www.npmjs.com/package/p/v/1.0.0',
      'https://www.npmjs.com/package/p/v/2.0.0',
      'https://www.npmjs.com/package/p/v/1.0.0', // version analyzed
    ]);
  });
});
