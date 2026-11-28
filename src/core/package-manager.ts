import type { PackageManager } from './types.js';

/**
 * Root-level lockfile decides, as `no-lockfile` does: pnpm wins over yarn, anything else is npm. A truncated tree may
 * hide a lockfile, in which case this says npm, the safe default.
 */
export function detectPackageManager(treePaths: readonly string[]): PackageManager {
  if (treePaths.includes('pnpm-lock.yaml')) return 'pnpm';
  if (treePaths.includes('yarn.lock')) return 'yarn';
  return 'npm';
}
