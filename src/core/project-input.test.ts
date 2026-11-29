import { describe, expect, it } from 'vitest';
import { apiRepoParam, parseRepoRef, repoKey } from './repo-ref.js';
import { npmPackageUrl, parseNpmName, parseProjectInput } from './project-input.js';

const github = (owner: string, repo: string) => ({ ok: true, value: { kind: 'github', ref: { owner, repo } } });
const npm = (name: string) => ({ ok: true, value: { kind: 'npm', name } });
const code = (input: string) => {
  const r = parseProjectInput(input);
  return r.ok ? `ok:${r.value.kind}` : r.error.code;
};

describe('parseProjectInput: GitHub', () => {
  it.each([
    ['owner/repo'],
    ['http://github.com/owner/repo.git/'],
    ['\t\nHTTPS://WWW.GitHub.com/owner/repo.GIT?tab=readme#top\n'],
    ['m.github.com/owner/repo'],
    ['git@github.com:owner/repo'],
    ['git@github.com:owner/repo.git'],
    ['ssh://git@github.com/owner/repo.git'],
    ['git+ssh://git@github.com/owner/repo.git'],
    ['git+https://github.com/owner/repo.git'],
    ['git://github.com/owner/repo'],
    ['github:owner/repo#main'],
    ['https://github.com/owner/repo/blob/main/package.json'],
    ['owner/repo/issues/1'],
    ['m.github.com/owner/repo/tree/feature/x/packages/p'],
  ])('%j is GitHub owner/repo', (input) => {
    expect(parseProjectInput(input)).toEqual(github('owner', 'repo'));
  });

  it('keeps typed casing and compares by lower-case key', () => {
    const r = parseProjectInput('\tHTTPS://WWW.GitHub.com/Owner/Repo.GIT?tab=readme#top\n');
    expect(r).toEqual(github('Owner', 'Repo'));
    if (r.ok && r.value.kind === 'github') expect(repoKey(r.value.ref)).toBe('owner/repo');
  });

  it('strips one .git only and keeps other suffixes', () => {
    expect(parseProjectInput('o/express.js')).toEqual(github('o', 'express.js'));
    expect(code('o/r.git.git')).toBe('invalid_repo');
  });

  it('clone transports do not accept a deeper path', () => {
    expect(code('git@github.com:o/r/tree/main')).toBe('invalid_repo');
    expect(code('git+https://github.com/o/r/tree/main')).toBe('invalid_repo');
  });

  it('owner-only forms are owner_only and name the owner', () => {
    for (const input of ['github.com/expressjs', 'github.com/orgs/expressjs', 'expressjs/', 'https://github.com/expressjs/', 'github:expressjs']) {
      const r = parseProjectInput(input);
      expect(r.ok, input).toBe(false);
      if (!r.ok) {
        expect(r.error.code, input).toBe('owner_only');
        expect(r.error.owner, input).toBe('expressjs');
        expect(r.error.message).toBe('Séance found the GitHub owner “expressjs” and needs a repository name.');
      }
    }
  });

  it.each([
    [''],
    ['   '],
    ['git clone https://github.com/o/r'],
    ['o/.git'],
    ['o/..'],
    ['o/r\nx'],
    ['https://user@github.com/o/r'],
    ['github.com/o%2Fr/x'],
    ['github.com'],
    ['github.com/'],
    ['https://github.com'],
    ['github.com:443/o/r'],
    ['ftp://github.com/o/r'],
    ['C:\\repo'],
    ['o\\r'],
    ['github.com//r'],
    ['github.com/orgs'],
    ['git@gitlab.com:o r'],
    ['https://github.com/o/r\u0000'],
  ])('%j is invalid_repo', (input) => {
    expect(code(input)).toBe('invalid_repo');
  });

  it('explains the length limit at the boundary', () => {
    const base = 'o/' + 'r'.repeat(10);
    expect(code(base + ' '.repeat(3000))).toBe('ok:github');
    const long = 'a'.repeat(2049);
    const r = parseProjectInput(long);
    expect(!r.ok && r.error.message).toBe('The project reference exceeds 2,048 characters.');
    expect(code('a'.repeat(2048))).toBe('invalid_npm');
    expect(code('https://github.com/o/r/' + 'x'.repeat(2025))).toBe('ok:github');
    expect(code('https://github.com/o/r/' + 'x'.repeat(2026))).toBe('invalid_repo');
  });

  it.each([['https://gitlab.com/o/r', 'gitlab.com'], ['https://github.com.example.org/o/r', 'github.com.example.org'], ['gitlab.com/o/r', 'gitlab.com'], ['git@bitbucket.org:o/r.git', 'bitbucket.org'], ['gitlab:o/r', 'gitlab.com']])(
    '%j is unsupported_host %s',
    (input, host) => {
      const r = parseProjectInput(input);
      expect(!r.ok && r.error.code).toBe('unsupported_host');
      expect(!r.ok && r.error.host).toBe(host);
      expect(!r.ok && r.error.message).toBe(`Séance cannot read repository links from “${host}”.`);
    },
  );

  it('never repeats userinfo, query or fragment in a message', () => {
    const r = parseProjectInput('https://gitlab.com/o/r?token=secret#frag');
    expect(!r.ok && r.error.message).not.toMatch(/secret|frag|token/);
  });
});

describe('parseProjectInput: npm', () => {
  it.each([
    ['a/b', github('a', 'b')],
    ['@a/b', npm('@a/b')],
    ['morgan', npm('morgan')],
    ['socket.io', npm('socket.io')],
    ['LegacyPkg', npm('LegacyPkg')],
    ['https://www.npmjs.com/package/morgan', npm('morgan')],
    ['http://npmjs.org/package/morgan/', npm('morgan')],
    ['www.npmjs.org/package/morgan/v/1.2.3?x=1#readme', npm('morgan')],
    ['npmjs.com/package/@scope/name/v/1.2.3-beta.1', npm('@scope/name')],
    ['npmjs.org/package/%40scope%2Fname', npm('@scope/name')],
    ['npmjs.com/package/%40scope%2fname/v/1.0.0', npm('@scope/name')],
    ['npmjs.com/package/%40scope/name', npm('@scope/name')],
    ['expressjs', npm('expressjs')],
  ])('%j', (input, expected) => {
    expect(parseProjectInput(input)).toEqual(expected);
  });

  it.each([
    ['@scope'],
    ['morgan@latest'],
    ['npmjs.com/search?q=morgan'],
    ['npmjs.org/package/morgan/v/latest'],
    ['npmjs.com/package/%40a%252Fb'],
    ['npmjs.com/package/%E0%A4%A'],
    ['npmjs.com/package/morgan/dependents'],
    ['https://registry.npmjs.org/morgan'],
    ['.hidden'],
    ['_private'],
    ['node_modules'],
    ['FAVICON.ICO'],
    ['@a/..'],
    ['@/b'],
    ['@a/b/c'],
    ['https://www.npmjs.com/package/'],
    ['npmjs.com/package/a%2Fb'],
    ['café'],
  ])('%j is invalid_npm', (input) => {
    expect(code(input)).toBe('invalid_npm');
  });

  it('applies the 214 character limit to the whole name', () => {
    expect(parseNpmName('a'.repeat(214)).ok).toBe(true);
    expect(parseNpmName('a'.repeat(215)).ok).toBe(false);
    expect(parseNpmName(`@${'a'.repeat(106)}/${'b'.repeat(106)}`).ok).toBe(true);
    expect(parseNpmName(`@${'a'.repeat(106)}/${'b'.repeat(107)}`).ok).toBe(false);
  });

  it('known host tokens alone are incomplete links, not npm packages', () => {
    for (const host of ['github.com', 'www.github.com', 'm.github.com', 'npmjs.com', 'www.npmjs.org']) expect(code(host)).toBe('invalid_repo');
  });
});

describe('API parameter and GitHub-only wrapper', () => {
  it('serializes GitHub by key and npm by canonical package page', () => {
    expect(apiRepoParam({ kind: 'github', ref: { owner: 'Owner', repo: 'Repo' } })).toBe('owner/repo');
    expect(apiRepoParam({ kind: 'npm', name: '@scope/name' })).toBe('https://www.npmjs.com/package/@scope/name');
    expect(parseProjectInput(npmPackageUrl('LegacyPkg'))).toEqual(npm('LegacyPkg'));
  });

  it('parseRepoRef keeps rejecting every slashless and npm form', () => {
    for (const input of ['morgan', '@a/b', 'npmjs.com/package/morgan', 'github.com/owner', 'owner']) {
      expect(parseRepoRef(input).ok, input).toBe(false);
    }
    expect(parseRepoRef('git@github.com:o/r')).toEqual({ ok: true, value: { owner: 'o', repo: 'r' } });
  });
});
