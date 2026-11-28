import { describe, expect, it } from 'vitest';
import { isSafeKitPath } from './paths.js';

describe('isSafeKitPath', () => {
  it('accepts paths inside .kiro/', () => {
    expect(isSafeKitPath('.kiro/specs/revival/tasks.md')).toBe(true);
    expect(isSafeKitPath('.kiro/hooks/a.json')).toBe(true);
  });

  it.each(['', 'kiro/a', '/abs/.kiro/a', '.kiro', '.kiro/', '.kiro//a', '.kiro/./a', '.kiro/../a', '.kiro/a/..', '.kiro\\a', '.kiro/a\0b', '../.kiro/a'])(
    'rejects %j',
    (path) => {
      expect(isSafeKitPath(path)).toBe(false);
    },
  );
});
