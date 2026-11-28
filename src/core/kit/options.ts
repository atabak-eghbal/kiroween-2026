import type { Autopsy } from '../types.js';
import { REPLACEMENTS } from './replacements.js';
import type { KitOptions, ResolvedKitOptions } from './types.js';

/** Supported Node.js LTS major. A constant, not a lookup, so kits need no clock or network. */
export const TARGET_NODE_LTS = 24;

export function resolveOptions(autopsy: Pick<Autopsy, 'packageManager'>, options: KitOptions = {}): ResolvedKitOptions {
  return {
    targetNode: options.targetNode ?? TARGET_NODE_LTS,
    replacements: options.replacements ?? REPLACEMENTS,
    packageManager: autopsy.packageManager,
  };
}
