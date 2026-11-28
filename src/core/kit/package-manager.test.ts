import { describe, expect, it } from 'vitest';
import { buildKit } from './build-kit.js';
import { everyKindAutopsy } from './test-autopsies.js';
import { commandsFor } from './package-manager.js';

describe('commandsFor', () => {
  it('gives the install and test commands of each manager', () => {
    expect(commandsFor('npm').installAndTest).toBe('npm install --no-audit --no-fund && npm test');
    expect(commandsFor('pnpm').installAndTest).toBe('pnpm install && pnpm test');
    expect(commandsFor('yarn').installAndTest).toBe('yarn install && yarn test');
  });
});

describe('kit for the autopsy package manager', () => {
  it.each([
    ['pnpm', 'pnpm test'],
    ['yarn', 'yarn test'],
    ['npm', 'npm test'],
  ] as const)('uses %s from the autopsy alone, with no tree', (packageManager, command) => {
    const kit = buildKit({ ...everyKindAutopsy(), packageManager });
    expect(JSON.parse(kit['.kiro/hooks/revival-verify-on-change.json'] as string).hooks[0].action.command).toBe(command);
    expect(kit['.kiro/specs/revival/design.md']).toContain(`- Package manager: ${packageManager}`);
  });
});
