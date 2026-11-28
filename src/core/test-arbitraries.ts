import fc from 'fast-check';
import type { PackageFacts } from './types.ts';

const OWNER_CHARS = [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-'];
const REPO_CHARS = [...OWNER_CHARS, '.', '_'];

export const ownerArb: fc.Arbitrary<string> = fc
  .array(fc.constantFrom(...OWNER_CHARS), { minLength: 1, maxLength: 39 })
  .map((cs) => cs.join(''));

/** Valid repository names: never `.`/`..` and never ending in `.git` (that suffix is stripped by design). */
export const repoNameArb: fc.Arbitrary<string> = fc
  .array(fc.constantFrom(...REPO_CHARS), { minLength: 1, maxLength: 100 })
  .map((cs) => cs.join(''))
  .filter((s) => s !== '.' && s !== '..' && !s.toLowerCase().endsWith('.git'));

export const semverArb: fc.Arbitrary<string> = fc
  .tuple(fc.nat({ max: 6 }), fc.nat({ max: 9 }), fc.nat({ max: 9 }))
  .map(([a, b, c]) => `${a}.${b}.${c}`);

export const prereleaseVersionArb: fc.Arbitrary<string> = fc
  .tuple(semverArb, fc.constantFrom('alpha', 'beta', 'rc'), fc.nat({ max: 5 }))
  .map(([v, tag, n]) => `${v}-${tag}.${n}`);

const simpleRangeArb: fc.Arbitrary<string> = fc.oneof(
  semverArb,
  fc.tuple(fc.constantFrom('^', '~', '>=', '>', '<=', '<', '='), semverArb).map(([op, v]) => `${op}${v}`),
  fc.nat({ max: 6 }).map((a) => `${a}.x`),
  fc.tuple(fc.nat({ max: 6 }), fc.nat({ max: 9 })).map(([a, b]) => `${a}.${b}.x`),
  fc.tuple(semverArb, semverArb).map(([a, b]) => `${a} - ${b}`),
  fc.tuple(semverArb, semverArb).map(([a, b]) => `>=${a} <${b}`),
  fc.constant('*'),
);

/** Valid npm ranges that contain no prerelease tag. */
export const rangeArb: fc.Arbitrary<string> = fc.oneof(
  simpleRangeArb,
  fc.tuple(simpleRangeArb, simpleRangeArb).map(([a, b]) => `${a} || ${b}`),
);

/** Ranges that name a prerelease explicitly. */
export const prereleaseRangeArb: fc.Arbitrary<string> = fc
  .tuple(fc.constantFrom('^', '~', '>=', ''), prereleaseVersionArb)
  .map(([op, v]) => `${op}${v}`);

const MIN_DATE = Date.parse('2012-01-01T00:00:00Z');
const MAX_DATE = Date.parse('2026-01-01T00:00:00Z');

export const isoDateArb: fc.Arbitrary<string> = fc
  .integer({ min: MIN_DATE, max: MAX_DATE })
  .map((ms) => new Date(ms).toISOString());

/** A registry entry: a set of unique versions (some prereleases) with random publish dates. */
export const packageFactsArb: fc.Arbitrary<PackageFacts> = fc
  .uniqueArray(fc.oneof({ weight: 4, arbitrary: semverArb }, { weight: 1, arbitrary: prereleaseVersionArb }), {
    minLength: 1,
    maxLength: 25,
  })
  .chain((versions) =>
    fc.array(isoDateArb, { minLength: versions.length, maxLength: versions.length }).map((dates) => ({
      versions: Object.fromEntries(versions.map((v, i) => [v, { published: dates[i] as string }])),
      latest: versions[0] as string,
    })),
  );
