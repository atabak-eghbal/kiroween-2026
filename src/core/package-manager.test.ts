import { describe, expect, it } from 'vitest';
import { diagnose } from './diagnose.js';
import { detectPackageManager } from './package-manager.js';
import { baseEvidence, NOW } from './test-evidence.js';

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

  it('ignores lockfiles that are not at the root', () => {
    expect(detectPackageManager(['packages/a/yarn.lock', 'docs/pnpm-lock.yaml'])).toBe('npm');
  });
});

describe('Autopsy.packageManager', () => {
  const withPaths = (paths: string[]) => diagnose(baseEvidence({ tree: { paths, truncated: false } }), NOW).packageManager;

  it('comes from the evidence tree', () => {
    expect(withPaths(['package.json', 'pnpm-lock.yaml'])).toBe('pnpm');
    expect(withPaths(['package.json', 'yarn.lock'])).toBe('yarn');
    expect(withPaths(['package.json', 'package-lock.json'])).toBe('npm');
  });

  it('is npm for a repository without a lockfile', () => {
    expect(withPaths(['package.json'])).toBe('npm');
  });
});
