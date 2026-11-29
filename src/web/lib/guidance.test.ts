import { describe, expect, it } from 'vitest';
import { guidanceFor, isEditable, isRetryable } from './guidance.js';

describe('guidanceFor', () => {
  it.each([
    ['invalid_repo', 'That is not a grave I recognize.', 'Try github.com/owner/repo or an npm package like morgan.'],
    ['owner_only', 'One name short of a séance.', 'Copy a repository link from that account, like github.com/expressjs/morgan.'],
    ['unsupported_host', 'The trail leaves GitHub.', 'Paste a public GitHub repository, like github.com/owner/repo, or enter its npm package name.'],
    ['invalid_npm', 'The package label is smudged.', 'Try morgan, @scope/name, or npmjs.com/package/morgan.'],
    ['npm_not_found', 'No package by that name.', 'Check the package spelling, or paste its GitHub link, like github.com/owner/repo.'],
    ['npm_repository_missing', 'The trail goes cold.', 'If you know its public GitHub repository, paste it directly, like github.com/owner/repo.'],
    ['npm_repository_unsupported', 'The trail leaves GitHub.', 'If the project has a public GitHub mirror, paste it directly, like github.com/owner/repo.'],
    ['npm_repository_invalid', 'The address is smudged.', 'Paste the project’s public GitHub repository, like github.com/owner/repo.'],
    ['npm_subdirectory', 'One room in a larger crypt.', 'To examine the whole repository, paste the owner/repo shown above.'],
    ['npm_root_mismatch', 'A different name on the headstone.', 'To examine the whole repository, paste the owner/repo shown above.'],
    ['not_found', 'This repo has crossed over… or never existed.', 'Check the owner and repository names, or try github.com/expressjs/morgan.'],
    ['no_package_json', 'Nothing here to resurrect.', 'Try a repository with a root package.json, like github.com/expressjs/morgan.'],
    ['npm_unavailable', 'The registry is quiet.', 'Try the same package again in a minute, or paste its GitHub repository directly.'],
  ])('%s', (code, headline, action) => {
    expect(guidanceFor(code)).toEqual({ headline, action });
  });

  it('uses a typed pair when the web layer has one', () => {
    expect(guidanceFor('npm_subdirectory', { pair: 'acme/tools' }).action).toBe('To examine the whole repository, enter acme/tools.');
    expect(guidanceFor('not_found', { pair: 'acme/tools' }).action).toBe(guidanceFor('not_found').action);
  });

  it('retries only transient failures and edits only permanent ones', () => {
    expect(isRetryable('npm_unavailable')).toBe(true);
    expect(isRetryable('npm_not_found')).toBe(false);
    for (const code of ['invalid_repo', 'owner_only', 'unsupported_host', 'invalid_npm', 'npm_not_found', 'npm_subdirectory', 'not_found', 'no_package_json']) {
      expect(isEditable(code), code).toBe(true);
      expect(isRetryable(code), code).toBe(false);
    }
    expect(isEditable('github_unavailable')).toBe(false);
  });
});
