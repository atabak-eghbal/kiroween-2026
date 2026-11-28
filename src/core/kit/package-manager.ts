import type { PackageManager } from '../types.js';

export type PackageManagerCommands = {
  /** Install command, e.g. `npm install --no-audit --no-fund`. */
  install: string;
  test: string;
  /** Install without running lifecycle scripts, for packages whose scripts look risky. */
  installIgnoringScripts: string;
  /** Install, then test, as one shell line. */
  installAndTest: string;
};

const COMMANDS: Record<PackageManager, Pick<PackageManagerCommands, 'install' | 'test' | 'installIgnoringScripts'>> = {
  npm: { install: 'npm install --no-audit --no-fund', test: 'npm test', installIgnoringScripts: 'npm install --no-audit --no-fund --ignore-scripts' },
  pnpm: { install: 'pnpm install', test: 'pnpm test', installIgnoringScripts: 'pnpm install --ignore-scripts' },
  yarn: { install: 'yarn install', test: 'yarn test', installIgnoringScripts: 'yarn install --ignore-scripts' },
};

export function commandsFor(pm: PackageManager): PackageManagerCommands {
  const { install, test, installIgnoringScripts } = COMMANDS[pm];
  return { install, test, installIgnoringScripts, installAndTest: `${install} && ${test}` };
}
