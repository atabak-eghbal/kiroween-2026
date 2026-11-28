import type { PackageManager } from './types.js';

export type PackageManagerCommands = {
  /** Install command, e.g. `npm install --no-audit --no-fund`. */
  install: string;
  test: string;
  /** Install, then test, as one shell line. */
  installAndTest: string;
};

const COMMANDS: Record<PackageManager, Pick<PackageManagerCommands, 'install' | 'test'>> = {
  npm: { install: 'npm install --no-audit --no-fund', test: 'npm test' },
  pnpm: { install: 'pnpm install', test: 'pnpm test' },
  yarn: { install: 'yarn install', test: 'yarn test' },
};

/** Root-level lockfile decides, as `no-lockfile` does; pnpm wins over yarn, anything else is npm. */
export function detectPackageManager(treePaths?: readonly string[]): PackageManager {
  if (treePaths === undefined) return 'npm';
  if (treePaths.includes('pnpm-lock.yaml')) return 'pnpm';
  if (treePaths.includes('yarn.lock')) return 'yarn';
  return 'npm';
}

export function commandsFor(pm: PackageManager): PackageManagerCommands {
  const { install, test } = COMMANDS[pm];
  return { install, test, installAndTest: `${install} && ${test}` };
}
