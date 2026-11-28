import type { PackageManager } from '../types.js';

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

export function commandsFor(pm: PackageManager): PackageManagerCommands {
  const { install, test } = COMMANDS[pm];
  return { install, test, installAndTest: `${install} && ${test}` };
}
