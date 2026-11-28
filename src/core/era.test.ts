import { describe, expect, it } from 'vitest';
import { registryTarget, resolveAtDeath } from './era.ts';
import type { PackageFacts } from './types.ts';

const DEATH = '2020-06-01T00:00:00.000Z';
const facts: PackageFacts = {
  latest: '3.0.0',
  versions: {
    '0.1.0': { published: '2018-01-01T00:00:00.000Z' },
    '0.2.0': { published: '2019-01-01T00:00:00.000Z' },
    '0.3.0': { published: '2021-01-01T00:00:00.000Z' },
    '1.0.0': { published: '2019-06-01T00:00:00.000Z' },
    '1.5.0': { published: '2020-06-01T00:00:00.000Z' }, // exactly at death: counts as before
    '1.6.0': { published: '2020-06-02T00:00:00.000Z' },
    '2.0.0-beta.1': { published: '2020-01-01T00:00:00.000Z' },
    '2.0.0': { published: '2021-06-01T00:00:00.000Z' },
    '3.0.0': { published: '2022-01-01T00:00:00.000Z' },
  },
};
const dep = (range: string, name = 'pkg') => ({ name, range, kind: 'prod' as const });

describe('resolveAtDeath', () => {
  it('picks the highest version published on or before death', () => {
    expect(resolveAtDeath(dep('^1.0.0'), facts, DEATH)).toMatchObject({
      status: 'resolved',
      version: '1.5.0',
      publishedAfterDeath: false,
    });
  });

  it('^0.x stays inside the 0 line', () => {
    expect(resolveAtDeath(dep('^0.1.0'), facts, DEATH)).toMatchObject({ version: '0.1.0' });
    expect(resolveAtDeath(dep('0.x'), facts, DEATH)).toMatchObject({ version: '0.2.0' });
  });

  it('falls back to the lowest satisfying version and flags it', () => {
    expect(resolveAtDeath(dep('^2.0.0'), facts, DEATH)).toMatchObject({
      status: 'resolved',
      version: '2.0.0',
      publishedAfterDeath: true,
    });
    expect(resolveAtDeath(dep('>=0.3.0 <1.0.0'), facts, DEATH)).toMatchObject({
      version: '0.3.0',
      publishedAfterDeath: true,
    });
  });

  it.each(['*', 'latest', 'LATEST', '', '  '])('treats %j as any non-prerelease version', (range) => {
    expect(resolveAtDeath(dep(range), facts, DEATH)).toMatchObject({
      status: 'resolved',
      version: '1.5.0',
      publishedAfterDeath: false,
    });
  });

  it('keeps the declared range on the result', () => {
    expect(resolveAtDeath(dep('latest'), facts, DEATH).range).toBe('latest');
  });

  it('allows prereleases only when the range names one', () => {
    expect(resolveAtDeath(dep('>=1.0.0'), facts, DEATH).version).toBe('1.5.0');
    expect(resolveAtDeath(dep('^2.0.0-beta.0'), facts, DEATH)).toMatchObject({
      version: '2.0.0-beta.1',
      publishedAfterDeath: false,
    });
  });

  it('is unresolved when nothing satisfies the range', () => {
    expect(resolveAtDeath(dep('^9.0.0'), facts, DEATH)).toMatchObject({ status: 'unresolved' });
  });

  it('is unresolved for dist-tags and garbage ranges', () => {
    expect(resolveAtDeath(dep('next'), facts, DEATH)).toMatchObject({ status: 'unresolved' });
    expect(resolveAtDeath(dep('not a range!'), facts, DEATH)).toMatchObject({ status: 'unresolved' });
  });

  it('maps missing and unknown registry entries to their statuses', () => {
    expect(resolveAtDeath(dep('^1.0.0'), { missing: true }, DEATH).status).toBe('missing');
    expect(resolveAtDeath(dep('^1.0.0'), { unknown: true }, DEATH).status).toBe('unknown');
  });

  it.each([
    ['git+https://github.com/a/b.git#v1', 'git'],
    ['git://github.com/a/b.git', 'git'],
    ['github:a/b', 'git'],
    ['a/b#main', 'git'],
    ['https://example.com/pkg.tgz', 'tarball'],
    ['file:../local', 'file:'],
    ['link:../local', 'link:'],
    ['workspace:^1.0.0', 'workspace:'],
    ['./vendor/pkg', 'path'],
  ])('marks %s unresolved without using registry data', (range, label) => {
    const result = resolveAtDeath(dep(range), { unknown: true }, DEATH);
    expect(result.status).toBe('unresolved');
    expect(result.reason).toContain(label);
    expect(result.version).toBeUndefined();
  });

  it('resolves npm: aliases against the aliased package', () => {
    expect(registryTarget('mine', 'npm:real@^1.0.0')).toEqual({
      kind: 'registry',
      name: 'real',
      range: '^1.0.0',
      aliasOf: 'real',
    });
    expect(registryTarget('mine', 'npm:@scope/real@~0.2.0')).toMatchObject({ name: '@scope/real', range: '~0.2.0' });
    expect(registryTarget('mine', 'npm:@scope/real')).toMatchObject({ name: '@scope/real', range: '*' });
    expect(resolveAtDeath(dep('npm:real@^1.0.0', 'mine'), facts, DEATH)).toMatchObject({
      name: 'mine',
      status: 'resolved',
      version: '1.5.0',
      reason: 'alias of real',
    });
  });

  it('does not treat scoped package names as GitHub shorthand', () => {
    expect(registryTarget('@scope/pkg', '^1.0.0')).toMatchObject({ kind: 'registry', name: '@scope/pkg' });
  });
});

describe('resolveAtDeath regressions', () => {
  // Shrunk counterexample from Property 3/4: `6.x` desugars to `<7.0.0-0`, which must not enable prereleases.
  it('6.x does not resolve to 6.0.0-alpha.0', () => {
    const only: PackageFacts = {
      latest: '6.0.0-alpha.0',
      versions: {
        '6.0.0-alpha.0': { published: '2012-01-01T00:00:00.000Z' },
        '0.0.0': { published: '2012-01-01T00:00:00.000Z' },
      },
    };
    expect(resolveAtDeath(dep('6.x'), only, '2012-01-01T00:00:00.000Z')).toMatchObject({ status: 'unresolved' });
  });
});
