import { describe, expect, it } from 'vitest';
import { npmMessages, parseRepositoryDeclaration } from './npm-repository.js';

const ok = (owner: string, repo: string, directory: string | null = null) => ({ ok: true, value: { ref: { owner, repo }, directory } });
const err = (code: string, extra: object = {}) => ({ ok: false, error: { code, ...extra } });

describe('parseRepositoryDeclaration', () => {
  it.each([
    ['github:expressjs/morgan'],
    ['expressjs/morgan'],
    ['git+https://github.com/expressjs/morgan.git'],
    [{ url: 'git+https://github.com/expressjs/morgan.git' }],
    [{ type: 'git', url: 'git://github.com/expressjs/morgan.git', directory: '' }],
    [{ url: 'expressjs/morgan', directory: '.' }],
    [{ url: 'expressjs/morgan', directory: './' }],
  ])('%j is the root of expressjs/morgan', (declaration) => {
    expect(parseRepositoryDeclaration(declaration)).toEqual(ok('expressjs', 'morgan'));
  });

  it('normalizes a non-root directory for display', () => {
    expect(parseRepositoryDeclaration({ url: 'git://github.com/acme/tools.git', directory: './packages/core/' })).toEqual(ok('acme', 'tools', 'packages/core'));
  });

  it.each([['/abs'], ['../core'], ['a/../b'], ['a\\b'], ['a\u0000b'], ['a//b'], ['C:/x'], ['a b']])('directory %j is invalid', (directory) => {
    expect(parseRepositoryDeclaration({ url: 'o/r', directory })).toEqual(err('npm_repository_invalid'));
  });

  it('a non-string directory is invalid', () => {
    expect(parseRepositoryDeclaration({ url: 'o/r', directory: 5 })).toEqual(err('npm_repository_invalid'));
  });

  it('separates missing, unsupported and invalid', () => {
    expect(parseRepositoryDeclaration('')).toEqual(err('npm_repository_missing'));
    expect(parseRepositoryDeclaration('  ')).toEqual(err('npm_repository_missing'));
    expect(parseRepositoryDeclaration({ url: '' })).toEqual(err('npm_repository_missing'));
    expect(parseRepositoryDeclaration('gitlab:team/lib')).toEqual(err('npm_repository_unsupported', { host: 'gitlab.com' }));
    expect(parseRepositoryDeclaration('git+ssh://git@bitbucket.org/team/lib.git')).toEqual(err('npm_repository_unsupported', { host: 'bitbucket.org' }));
    expect(parseRepositoryDeclaration('https://git.example.com/team/lib')).toEqual(err('npm_repository_unsupported', { host: 'git.example.com' }));
    expect(parseRepositoryDeclaration({ url: 42 })).toEqual(err('npm_repository_invalid'));
    expect(parseRepositoryDeclaration(42)).toEqual(err('npm_repository_invalid'));
    expect(parseRepositoryDeclaration(['o/r'])).toEqual(err('npm_repository_invalid'));
  });

  it('never turns a bare package name or an owner into a repository', () => {
    expect(parseRepositoryDeclaration('morgan')).toEqual(err('npm_repository_invalid'));
    expect(parseRepositoryDeclaration('https://github.com/expressjs')).toEqual(err('npm_repository_invalid'));
  });
});

describe('npmMessages', () => {
  it('uses the exact sentences', () => {
    expect(npmMessages.unsupported('lib', 'gitlab.com')).toBe('The npm package “lib” lists GitLab as its source host.');
    expect(npmMessages.unsupported('lib', 'bitbucket.org')).toBe('The npm package “lib” lists Bitbucket as its source host.');
    expect(npmMessages.unsupported('lib', 'git.example.com')).toBe('The npm package “lib” lists “git.example.com” as its source host.');
    expect(npmMessages.subdirectory('@acme/core', 'packages/core', { owner: 'acme', repo: 'tools' })).toBe(
      'The npm package “@acme/core” lists “packages/core” inside “acme/tools”, and Séance currently examines repository roots.',
    );
    expect(npmMessages.rootMismatch('@acme/core', { owner: 'acme', repo: 'tools' })).toBe('The root package.json in “acme/tools” does not identify the npm package “@acme/core”.');
    expect(npmMessages.notFound('x')).toBe('The public npm registry has no published package named “x”.');
    expect(npmMessages.unavailable('x')).toBe('Séance could not retrieve repository information for “x” from the npm registry.');
  });
});
