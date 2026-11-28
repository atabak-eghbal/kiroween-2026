import { describe, expect, it } from 'vitest';
import type { Advisory } from '../types.js';
import { baseEvidence, ctxFor, resolved } from '../test-evidence.js';
import { detect } from './vulnerable-dependency.js';

const adv = (id: string, severity: Advisory['severity'], summary?: string): Advisory => ({
  id,
  severity,
  url: `https://osv.dev/vulnerability/${id}`,
  ...(summary === undefined ? {} : { summary }),
});
const run = (advisories: Advisory[]) => detect(baseEvidence({ vulns: { 'p@1.0.0': advisories } }), ctxFor([resolved('p', '1.0.0')]));

describe('vulnerable-dependency', () => {
  it('is critical when any advisory is critical', () => {
    expect(run([adv('A', 'low'), adv('B', 'critical')])[0]?.severity).toBe('critical');
  });
  it('is minor when every advisory is low', () => {
    expect(run([adv('A', 'low'), adv('B', 'low')])[0]?.severity).toBe('minor');
  });
  it('is major otherwise, including unknown-severity advisories', () => {
    expect(run([adv('A', 'high')])[0]?.severity).toBe('major');
    expect(run([adv('A', 'low'), adv('B', 'unknown')])[0]?.severity).toBe('major');
  });
  it('lists each advisory with its link, and the summary when fetched', () => {
    const [f] = run([adv('GHSA-2', 'high'), adv('GHSA-1', 'moderate', 'ReDoS')]);
    expect(f?.evidence).toEqual([
      { label: 'GHSA-1 (moderate)', value: 'GHSA-1: ReDoS', source: 'OSV.dev', url: 'https://osv.dev/vulnerability/GHSA-1' },
      { label: 'GHSA-2 (high)', value: 'GHSA-2', source: 'OSV.dev', url: 'https://osv.dev/vulnerability/GHSA-2' },
      {
        label: 'Version analyzed',
        value: '1.0.0 (estimated from the range ^1.0.0 at the time of death)',
        source: 'npm registry',
        url: 'https://www.npmjs.com/package/p/v/1.0.0',
      },
    ]);
  });
  it('ignores other versions, empty lists and unknown OSV data', () => {
    expect(detect(baseEvidence({ vulns: { 'p@2.0.0': [adv('A', 'high')] } }), ctxFor([resolved('p', '1.0.0')]))).toEqual([]);
    expect(run([])).toEqual([]);
    expect(detect(baseEvidence({ vulns: { unknown: true } }), ctxFor([resolved('p', '1.0.0')]))).toEqual([]);
  });
});
