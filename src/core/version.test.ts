import { describe, expect, it } from 'vitest';
import { ENGINE_VERSION } from './version.ts';

describe('engine version', () => {
  it('is a semver-looking string', () => {
    expect(ENGINE_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
