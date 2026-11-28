import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { loadResurrections, parseResurrection } from './resurrections.js';

const valid = {
  schemaVersion: 1,
  repo: 'a/b',
  upstreamUrl: 'https://github.com/a/b',
  lastUpstreamCommit: { sha: 'abc', date: '2018-01-20' },
  autopsy: { snapshot: 'fixtures/evidence/a__b.json', score: 0, verdict: 'Fossilized', findings: 3 },
  before: { node: 'v24', install: { exitCode: 1 }, test: { exitCode: 1, error: 'boom' } },
  revival: { agent: 'k', tasks: 2, commits: 2, firstAttempt: 'stalled', testsBefore: 4, testsAfter: 4 },
  after: {
    node: 'v24',
    install: { exitCode: 0 },
    test: { exitCode: 0, passing: 4 },
    fork: 'https://github.com/x/b',
    ciRun: { url: 'https://github.com/x/b/actions/runs/1', conclusion: 'success' },
  },
  recordedAt: '2026-01-01',
};
const clone = () => structuredClone(valid) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const requiredPaths: string[][] = [
  ['repo'], ['upstreamUrl'], ['lastUpstreamCommit', 'date'], ['autopsy', 'score'], ['autopsy', 'verdict'],
  ['autopsy', 'findings'], ['before', 'test', 'error'], ['after', 'test', 'passing'], ['after', 'fork'],
  ['after', 'ciRun', 'url'], ['revival', 'firstAttempt'], ['revival', 'testsAfter'],
];

describe('resurrection schema', () => {
  // Property 1, validates 1.2, 1.3
  it('accepts valid data and rejects any missing required field', () => {
    expect(parseResurrection(valid)).toEqual(valid);
    fc.assert(
      fc.property(fc.constantFrom(...requiredPaths), (path) => {
        const data = clone();
        let node = data;
        for (const p of path.slice(0, -1)) node = node[p];
        delete node[path[path.length - 1]!];
        expect(() => parseResurrection(data)).toThrow();
      }),
      { numRuns: 200 },
    );
  });

  // Property 2, validates 1.4
  it('rejects a link that is not an https://github.com/ URL', () => {
    const fields = [['upstreamUrl'], ['after', 'fork'], ['after', 'ciRun', 'url']];
    fc.assert(
      fc.property(fc.constantFrom(...fields), fc.webUrl().filter((u) => !u.startsWith('https://github.com/')), (path, url) => {
        const data = clone();
        let node = data;
        for (const p of path.slice(0, -1)) node = node[p];
        node[path[path.length - 1]!] = url;
        expect(() => parseResurrection(data)).toThrow();
      }),
      { numRuns: 200 },
    );
  });

  // Property 5, validates 1.5
  it('orders resurrections the same way for any file order', () => {
    const names = ['z/z', 'a/a', 'm/m', 'b/c'];
    const file = (repo: string) => [`../../fixtures/resurrections/${repo.replace('/', '__')}.json`, { ...valid, repo }] as const;
    const expected = loadResurrections(Object.fromEntries(names.map(file))).map((r) => r.repo);
    expect(expected).toEqual([...names].sort());
    fc.assert(
      fc.property(fc.shuffledSubarray(names, { minLength: 4, maxLength: 4 }), (order) => {
        expect(loadResurrections(Object.fromEntries(order.map(file))).map((r) => r.repo)).toEqual(expected);
      }),
      { numRuns: 200 },
    );
  });

  it('names the file when it is invalid', () => {
    expect(() => loadResurrections({ '../x/bad__file.json': {} })).toThrow(/bad__file\.json/);
  });
});
