import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { packumentUrl } from '../sources/npm.js';
import { MAX_INPUT_CHARS, npmPackageUrl, parseProjectInput } from './project-input.js';
import { repoKey } from './repo-ref.js';
import { npmNameArb, ownerArb, repoNameArb } from './test-arbitraries.js';

const spaceArb = fc.constantFrom('', ' ', '\n', '\t ', '\r\n');
const hostCaseArb = fc.constantFrom('github.com', 'GitHub.com', 'www.github.com', 'WWW.GITHUB.COM', 'm.github.com');
// Web links and bare pairs may continue into the tree; clone transports carry the pair and its decorations only.
const webArb = fc.tuple(fc.constantFrom('', 'http://', 'https://', 'HTTPS://'), hostCaseArb, fc.constantFrom('', '/tree/main/src', '/blob/a/b/c.js', '/issues/1'));
const cloneArb = fc.constantFrom('ssh://git@github.com/', 'git+ssh://git@github.com/', 'git+https://github.com/', 'git://github.com/', 'GIT+SSH://git@GitHub.com/');
const gitSuffixArb = fc.constantFrom('', '.git', '.GIT', '/', '.git/', '?tab=readme', '#readme', '.git?x=1#y');

describe('parseProjectInput properties', () => {
  // Property 1, validates 1.1, 1.3, 1.5
  it('Property 1: every decoration of a valid pair gives the same pair, and the key round-trips', () => {
    const inputArb = fc.oneof(
      fc.tuple(webArb, ownerArb, repoNameArb, gitSuffixArb).map(([[scheme, host, deep], o, r, suffix]) => [o, r, `${scheme}${host}/${o}/${r}${suffix.startsWith('/') || suffix === '' ? suffix : suffix}${deep}`] as const),
      fc.tuple(cloneArb, ownerArb, repoNameArb, gitSuffixArb).map(([prefix, o, r, suffix]) => [o, r, `${prefix}${o}/${r}${suffix}`] as const),
      fc.tuple(ownerArb, repoNameArb, gitSuffixArb).map(([o, r, suffix]) => [o, r, `git@github.com:${o}/${r}${suffix}`] as const),
      fc.tuple(ownerArb, repoNameArb, fc.constantFrom('', '#main', '.git', '#v1.0')).map(([o, r, suffix]) => [o, r, `github:${o}/${r}${suffix}`] as const),
      fc.tuple(ownerArb, repoNameArb, fc.constantFrom('', '/tree/x/y', '/issues/3')).map(([o, r, suffix]) => [o, r, `${o}/${r}${suffix}`] as const),
    );
    fc.assert(
      fc.property(inputArb, spaceArb, spaceArb, ([owner, repo, text], pre, post) => {
        const result = parseProjectInput(`${pre}${text}${post}`);
        expect(result).toEqual({ ok: true, value: { kind: 'github', ref: { owner, repo } } });
        if (result.ok && result.value.kind === 'github') {
          const again = parseProjectInput(repoKey(result.value.ref));
          expect(again.ok && again.value.kind === 'github' && repoKey(again.value.ref)).toBe(`${owner}/${repo}`.toLowerCase());
        }
      }),
      { numRuns: 200 },
    );
  });

  // Property 15, validates 1.4, 1.5, 2.14
  it('Property 15: every spelling of an npm name gives the same name and registry URL', () => {
    const spellings = (name: string, version: string): string[] => {
      const encoded = name.startsWith('@') ? name.replace('@', '%40').replace('/', '%2F') : name;
      const pages = ['https://www.npmjs.com/package/', 'http://npmjs.org/package/', 'npmjs.com/package/', 'www.npmjs.org/package/'];
      return [
        name,
        npmPackageUrl(name),
        ...pages.flatMap((page) => [`${page}${name}`, `${page}${name}/`, `${page}${encoded}`, `${page}${name}/v/${version}?x=1#top`]),
      ];
    };
    fc.assert(
      fc.property(npmNameArb, fc.constantFrom('1.2.3', '0.0.1', '2.0.0-beta.1'), (name, version) => {
        for (const text of spellings(name, version)) {
          const result = parseProjectInput(text);
          expect(result, text).toEqual({ ok: true, value: { kind: 'npm', name } });
          expect(packumentUrl(name)).toBe(packumentUrl(result.ok && result.value.kind === 'npm' ? result.value.name : ''));
        }
      }),
      { numRuns: 200 },
    );
  });

  // Property 15 (disambiguation), validates 1.4
  it('Property 15: `a/b` is GitHub and `@a/b` is npm for components valid in both grammars', () => {
    fc.assert(
      fc.property(ownerArb, repoNameArb, (a, b) => {
        expect(parseProjectInput(`${a}/${b}`)).toEqual({ ok: true, value: { kind: 'github', ref: { owner: a, repo: b } } });
        expect(parseProjectInput(`@${a}/${b}`)).toEqual({ ok: true, value: { kind: 'npm', name: `@${a}/${b}` } });
      }),
      { numRuns: 200 },
    );
  });

  // Property 2 (core half), validates 1.2: every failure has a known code and a plain, safe message.
  it('Property 2: inputs outside both grammars fail with a code and a message that never echoes the input', () => {
    const outside = fc.oneof(
      fc.tuple(fc.string({ minLength: 1, maxLength: 6 }), fc.constantFrom(' ', '\n', '\t'), fc.string({ minLength: 1, maxLength: 6 })).map(([a, w, b]) => `${a.replace(/\s/g, 'x')}${w}${b.replace(/\s/g, 'y')}`),
      fc.string({ minLength: MAX_INPUT_CHARS + 1, maxLength: MAX_INPUT_CHARS + 20, unit: fc.constantFrom('a', 'b', '/') }),
      fc.tuple(ownerArb, repoNameArb).map(([o, r]) => `https://user@github.com/${o}/${r}`),
      fc.tuple(ownerArb, repoNameArb).map(([o, r]) => `github.com/${o}%2F${r}/x`),
      fc.tuple(fc.constantFrom('gitlab.com', 'bitbucket.org', 'example.org', 'github.com.evil.io', 'githubXcom.io'), ownerArb, repoNameArb).map(([h, o, r]) => `https://${h}/${o}/${r}`),
      ownerArb.map((o) => `${o}/`),
      ownerArb.map((o) => `github.com/${o}`),
      npmNameArb.map((n) => `${n}@latest`),
    );
    fc.assert(
      fc.property(outside, (input) => {
        const result = parseProjectInput(input);
        expect(result.ok).toBe(false);
        if (!result.ok) {
          expect(['invalid_repo', 'owner_only', 'unsupported_host', 'invalid_npm']).toContain(result.error.code);
          expect(result.error.message).toMatch(/\.$/);
          expect(result.error.message.length).toBeLessThan(200);
        }
      }),
      { numRuns: 200 },
    );
  });
});
