import fc from 'fast-check';
import * as semver from 'semver';
import { describe, expect, it } from 'vitest';
import { resolveAtDeath } from './era.js';
import { isoDateArb, packageFactsArb, rangeArb } from './test-arbitraries.js';

const dep = (range: string) => ({ name: 'pkg', range, kind: 'prod' as const });

describe('resolveAtDeath properties', () => {
  // Property 3, validates 3.1 and 3.2: the resolved version is the maximum satisfying version published by death,
  // or, when none exists, the minimum satisfying version flagged as published after death.
  it('Property 3: resolves to the maximum pre-death match', () => {
    fc.assert(
      fc.property(rangeArb, packageFactsArb, isoDateArb, (range, facts, death) => {
        const result = resolveAtDeath(dep(range), facts, death);
        const satisfying = Object.keys(facts.versions).filter((v) => semver.satisfies(v, range));
        const beforeDeath = satisfying.filter((v) => Date.parse(facts.versions[v]!.published) <= Date.parse(death));

        if (result.status === 'unresolved') {
          expect(satisfying).toEqual([]);
          return;
        }
        expect(result.status).toBe('resolved');
        const version = result.version!;
        expect(semver.satisfies(version, range)).toBe(true);
        if (result.publishedAfterDeath === false) {
          expect(Date.parse(facts.versions[version]!.published)).toBeLessThanOrEqual(Date.parse(death));
          for (const other of beforeDeath) expect(semver.gt(other, version)).toBe(false);
        } else {
          expect(beforeDeath).toEqual([]);
          for (const other of satisfying) expect(semver.lt(other, version)).toBe(false);
        }
      }),
      { numRuns: 200 },
    );
  });

  // Property 4, validates 3.5: a range without a prerelease tag never resolves to a prerelease.
  it('Property 4: never resolves to a prerelease for a range without one', () => {
    fc.assert(
      fc.property(rangeArb, packageFactsArb, isoDateArb, (range, facts, death) => {
        const result = resolveAtDeath(dep(range), facts, death);
        if (result.version !== undefined) {
          expect(semver.prerelease(result.version)).toBeNull();
        }
      }),
      { numRuns: 200 },
    );
  });
});
