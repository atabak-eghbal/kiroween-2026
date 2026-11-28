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

/** Hooks never install: an install runs the package's lifecycle scripts, which a dead package must not get to do on every save. */
export function onChangeHook(pm: PackageManager): HookFile {
  return {
    version: 'v1',
    hooks: [
      {
        name: 'Revival: test on change',
        description: 'Runs the test command (never an install) after package.json or source files are saved.',
        trigger: 'PostFileSave',
        matcher: CHANGE_MATCHER,
        action: { type: 'command', command: commandsFor(pm).test },
        timeout: 600,
      },
    ],
  };
}

export function afterTaskHook(pm: PackageManager): HookFile {
  return {
    version: 'v1',
    hooks: [
      {
        name: 'Revival: test after each task',
        description: 'After a spec task finishes, runs the test command (never an install). A failure fails the hook.',
        trigger: 'PostTaskExec',
        action: { type: 'command', command: commandsFor(pm).test },
        timeout: 600,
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
