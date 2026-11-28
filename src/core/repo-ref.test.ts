import { describe, expect, it } from 'vitest';
import { INVALID_REPO_MESSAGE, parseRepoRef, repoKey } from './repo-ref.js';

describe('parseRepoRef', () => {
  it.each([
    ['owner/repo'],
    ['github.com/owner/repo'],
    ['www.github.com/owner/repo'],
    ['https://github.com/owner/repo'],
    ['https://github.com/owner/repo.git'],
    ['https://github.com/owner/repo/'],
    ['https://github.com/owner/repo/tree/main/src'],
    ['  https://github.com/owner/repo?tab=readme  '],
  ])('normalizes %s', (input) => {
    expect(parseRepoRef(input)).toEqual({ ok: true, value: { owner: 'owner', repo: 'repo' } });
  });

  it('trims leading whitespace from the bare reference " 0/a"', () => {
    expect(parseRepoRef(' 0/a')).toEqual({ ok: true, value: { owner: '0', repo: 'a' } });
  });

  it('keeps names with dots, underscores and a .js suffix', () => {
    expect(parseRepoRef('https://github.com/expressjs/express.js')).toEqual({
      ok: true,
      value: { owner: 'expressjs', repo: 'express.js' },
    });
    expect(parseRepoRef('a/b_c.d-e')).toEqual({ ok: true, value: { owner: 'a', repo: 'b_c.d-e' } });
  });

  it('keeps the typed casing but compares case-insensitively', () => {
    const a = parseRepoRef('Owner/Repo');
    const b = parseRepoRef('owner/repo');
    expect(a).toEqual({ ok: true, value: { owner: 'Owner', repo: 'Repo' } });
    if (a.ok && b.ok) expect(repoKey(a.value)).toBe(repoKey(b.value));
  });

  it.each([
    [''],
    ['   '],
    ['owner'],
    ['github.com/owner'],
    ['https://gitlab.com/owner/repo'],
    ['https://example.com/owner/repo'],
    ['owner/'],
    ['owner/.'],
    ['owner/..'],
    ['owner/.git'],
    ['ow ner/repo'],
    ['own.er/repo'],
    ['-/' + 'x'.repeat(101)],
    ['a'.repeat(40) + '/repo'],
  ])('rejects %j with the plain message', (input) => {
    expect(parseRepoRef(input)).toEqual({ ok: false, error: INVALID_REPO_MESSAGE });
  });
});
