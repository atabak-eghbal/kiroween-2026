import { describe, expect, it } from 'vitest';
import { renderHooks } from './render-hooks.js';

describe('renderHooks', () => {
  it('writes the exact change hook for npm', () => {
    expect(JSON.parse(renderHooks('npm')['.kiro/hooks/revival-verify-on-change.json'] as string)).toEqual({
      version: 'v1',
      hooks: [
        {
          name: 'Revival: install and test on change',
          description: 'Runs install and the tests after package.json or source files are saved.',
          trigger: 'PostFileSave',
          matcher: '^(?!.*(node_modules|\\.git)/).*(\\.(js|jsx|cjs|mjs|ts|tsx)|package\\.json)$',
          action: { type: 'command', command: 'npm install --no-audit --no-fund && npm test' },
          timeout: 600,
        },
      ],
    });
  });

  it('writes the exact after-task hook for pnpm', () => {
    expect(JSON.parse(renderHooks('pnpm')['.kiro/hooks/revival-verify-after-task.json'] as string)).toEqual({
      version: 'v1',
      hooks: [
        {
          name: 'Revival: verify after each task',
          description: 'After a spec task finishes, run install and tests; stop on failure.',
          trigger: 'PostTaskExec',
          action: {
            type: 'agent',
            prompt:
              'Run `pnpm install` and `pnpm test`. If either fails, fix the cause inside the task you just finished or stop and report. Do not start the next task until both pass.',
          },
        },
      ],
    });
  });

  it('ends each file with one newline', () => {
    for (const text of Object.values(renderHooks('yarn'))) expect(text).toMatch(/[^\n]\n$/);
  });
});
