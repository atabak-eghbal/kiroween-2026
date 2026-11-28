import { describe, expect, it } from 'vitest';
import { commandsFor, detectPackageManager } from './package-manager.js';

describe('detectPackageManager', () => {
  it('detects pnpm, then yarn, otherwise npm', () => {
    expect(detectPackageManager(['package.json', 'pnpm-lock.yaml'])).toBe('pnpm');
    expect(detectPackageManager(['yarn.lock', 'package.json'])).toBe('yarn');
    expect(detectPackageManager(['package-lock.json'])).toBe('npm');
    expect(detectPackageManager([])).toBe('npm');
  });

  it('prefers pnpm when both lockfiles exist', () => {
    expect(detectPackageManager(['yarn.lock', 'pnpm-lock.yaml'])).toBe('pnpm');
  });

  it('uses npm when the tree is not available', () => {
    expect(detectPackageManager(undefined)).toBe('npm');
  });

  it('ignores lockfiles that are not at the root', () => {
    expect(detectPackageManager(['packages/a/yarn.lock', 'docs/pnpm-lock.yaml'])).toBe('npm');
  });

  it('gives the install and test commands of each manager', () => {
    expect(commandsFor('npm').installAndTest).toBe('npm install --no-audit --no-fund && npm test');
    expect(commandsFor('pnpm').installAndTest).toBe('pnpm install && pnpm test');
    expect(commandsFor('yarn').installAndTest).toBe('yarn install && yarn test');
  });
});
