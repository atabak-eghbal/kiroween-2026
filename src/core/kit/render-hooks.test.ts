import { describe, expect, it } from 'vitest';
import { renderHooks } from './render-hooks.js';

describe('renderHooks', () => {
  it('writes the exact change hook for npm: the test command only, no install', () => {
    expect(JSON.parse(renderHooks('npm')['.kiro/hooks/revival-verify-on-change.json'] as string)).toEqual({
      version: 'v1',
      hooks: [
        {
          name: 'Revival: test on change',
          description: 'Runs the test command (never an install) after package.json or source files are saved.',
          trigger: 'PostFileSave',
          matcher: '^(?!.*(node_modules|\\.git)/).*(\\.(js|jsx|cjs|mjs|ts|tsx)|package\\.json)$',
          action: { type: 'command', command: 'npm test' },
          timeout: 600,
        },
      ],
    });
  });

  it('writes the exact after-task hook for pnpm: the test command only, no install', () => {
    expect(JSON.parse(renderHooks('pnpm')['.kiro/hooks/revival-verify-after-task.json'] as string)).toEqual({
      version: 'v1',
      hooks: [
        {
          name: 'Revival: test after each task',
          description: 'After a spec task finishes, runs the test command (never an install). A failure fails the hook.',
          trigger: 'PostTaskExec',
          action: { type: 'command', command: 'pnpm test' },
          timeout: 600,
        },
      ],
    });
  });

  it('ends each file with one newline', () => {
    for (const text of Object.values(renderHooks('yarn'))) expect(text).toMatch(/[^\n]\n$/);
  });
});
