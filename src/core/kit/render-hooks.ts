import type { HookFile } from './hook-schema.js';
import { commandsFor } from './package-manager.js';
import type { PackageManager } from '../types.js';

export const ON_CHANGE_HOOK_PATH = '.kiro/hooks/revival-verify-on-change.json';
export const AFTER_TASK_HOOK_PATH = '.kiro/hooks/revival-verify-after-task.json';

/**
 * Regex against the saved file's path: package.json and JavaScript or TypeScript sources, never node_modules or .git.
 * Lockfiles end in neither `package.json` nor a source extension, so an install cannot retrigger the hook.
 */
export const CHANGE_MATCHER = '^(?!.*(node_modules|\\.git)/).*(\\.(js|jsx|cjs|mjs|ts|tsx)|package\\.json)$';

export function onChangeHook(pm: PackageManager): HookFile {
  return {
    version: 'v1',
    hooks: [
      {
        name: 'Revival: install and test on change',
        description: 'Runs install and the tests after package.json or source files are saved.',
        trigger: 'PostFileSave',
        matcher: CHANGE_MATCHER,
        action: { type: 'command', command: commandsFor(pm).installAndTest },
        timeout: 600,
      },
    ],
  };
}

export function afterTaskHook(pm: PackageManager): HookFile {
  const { install, test } = commandsFor(pm);
  return {
    version: 'v1',
    hooks: [
      {
        name: 'Revival: verify after each task',
        description: 'After a spec task finishes, run install and tests; stop on failure.',
        trigger: 'PostTaskExec',
        action: {
          type: 'agent',
          prompt: `Run \`${install}\` and \`${test}\`. If either fails, fix the cause inside the task you just finished or stop and report. Do not start the next task until both pass.`,
        },
      },
    ],
  };
}

const serialize = (hook: HookFile): string => `${JSON.stringify(hook, null, 2)}\n`;

export function renderHooks(pm: PackageManager): Record<string, string> {
  return {
    [ON_CHANGE_HOOK_PATH]: serialize(onChangeHook(pm)),
    [AFTER_TASK_HOOK_PATH]: serialize(afterTaskHook(pm)),
  };
}
