import type { Autopsy } from '../types.js';
import { resolveOptions } from './options.js';
import { planTasks } from './plan.js';
import { renderAgent } from './render-agent.js';
import { renderHooks } from './render-hooks.js';
import { renderDesign, renderRequirements, renderTasks } from './render-spec.js';
import { renderSteering } from './render-steering.js';
import { compareText, finalizeText } from './text.js';
import type { Kit, KitOptions } from './types.js';

/** Fixed list of kit files (Requirement 2.1); every path is a literal, so user data cannot reach a path. */
export const KIT_PATHS = [
  '.kiro/agents/reviver.json',
  '.kiro/hooks/revival-verify-after-task.json',
  '.kiro/hooks/revival-verify-on-change.json',
  '.kiro/specs/revival/design.md',
  '.kiro/specs/revival/requirements.md',
  '.kiro/specs/revival/tasks.md',
  '.kiro/steering/revival-policy.md',
] as const;

/** Pure: the same autopsy and options always give byte-identical files. No clock, no I/O. */
export function buildKit(autopsy: Autopsy, kitOptions?: KitOptions): Kit {
  const options = resolveOptions(autopsy, kitOptions);
  const tasks = planTasks(autopsy, kitOptions);
  const files: Record<string, string> = {
    '.kiro/specs/revival/requirements.md': renderRequirements(autopsy, options),
    '.kiro/specs/revival/design.md': renderDesign(autopsy, options, tasks.length),
    '.kiro/specs/revival/tasks.md': renderTasks(tasks, options),
    '.kiro/steering/revival-policy.md': renderSteering(`${autopsy.repo.owner}/${autopsy.repo.name}`, options.packageManager),
    ...renderHooks(options.packageManager),
    ...renderAgent(`${autopsy.repo.owner}/${autopsy.repo.name}`, options.packageManager),
  };
  const sorted = Object.keys(files).sort(compareText);
  return Object.freeze(Object.fromEntries(sorted.map((path) => [path, finalizeText(files[path] as string)])));
}
