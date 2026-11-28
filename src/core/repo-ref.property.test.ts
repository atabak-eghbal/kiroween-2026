import fc from 'fast-check';
import { describe, it } from 'vitest';
import { expect } from 'vitest';
import { INVALID_REPO_MESSAGE, parseRepoRef, repoKey } from './repo-ref.js';
import { ownerArb, repoNameArb } from './test-arbitraries.js';

const prefixArb = fc.constantFrom(
  '',
  'github.com/',
  'www.github.com/',
  'https://github.com/',
  'http://github.com/',
  'https://www.github.com/',
  'HTTPS://GitHub.com/',
);
const suffixArb = fc.constantFrom('', '.git', '/', '.git/', '/tree/main/src', '/issues/1', '?tab=readme', '#readme');
const spaceArb = fc.constantFrom('', ' ', '\n', '\t ');

describe('parseRepoRef properties', () => {
  // Property 1, validates 1.1 and 1.3: decorations never change the parsed reference (casing kept, key case-insensitive).
  it('Property 1: round-trips any valid reference through every accepted decoration', () => {
    fc.assert(
      fc.property(ownerArb, repoNameArb, prefixArb, suffixArb, spaceArb, spaceArb, (owner, repo, prefix, suffix, pre, post) => {
        const result = parseRepoRef(`${pre}${prefix}${owner}/${repo}${suffix}${post}`);
        expect(result).toEqual({ ok: true, value: { owner, repo } });
        if (result.ok) {
          expect(repoKey(result.value)).toBe(`${owner}/${repo}`.toLowerCase());
        }
      }),
      { numRuns: 200 },
    );
  });

  const invalidArb = fc.oneof(
    fc.string().filter((s) => !s.includes('/')),
    fc.tuple(fc.string({ minLength: 1 }), repoNameArb).filter(([o]) => !/^[A-Za-z0-9-]{1,39}$/.test(o.trimStart()) && !o.includes('/')).map(([o, r]) => `${o}/${r}`),
    ownerArb.map((o) => `${o}/`),
    ownerArb.map((o) => `${o}/.`),
    ownerArb.map((o) => `${o}/..`),
    fc.tuple(fc.string({ minLength: 40, maxLength: 60, unit: fc.constantFrom(...'abc') }), repoNameArb).map(([o, r]) => `${o}/${r}`),
    fc.tuple(ownerArb, fc.string({ minLength: 101, maxLength: 120, unit: fc.constantFrom(...'abc') })).map(([o, r]) => `${o}/${r}`),
    fc.tuple(fc.constantFrom('gitlab.com', 'bitbucket.org', 'example.com'), ownerArb, repoNameArb).map(([h, o, r]) => `https://${h}/${o}/${r}`),
    fc.tuple(ownerArb, repoNameArb).map(([o, r]) => `https://${o}/${r}`),
    ownerArb.map((o) => `github.com/${o}`),
  );

  // Property 2, validates 1.2: input that is not a GitHub reference is rejected with the fixed message.
  it('Property 2: rejects every invalid input with the plain message', () => {
    fc.assert(
      fc.property(invalidArb, (input) => {
        expect(parseRepoRef(input)).toEqual({ ok: false, error: INVALID_REPO_MESSAGE });
      }),
      { numRuns: 200 },
    );
  });
});
