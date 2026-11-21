# Design: autopsy-core

## Overview
Three layers with one-way dependencies: `api/` → `src/sources/` → `src/core/`. The core is a pure function
`diagnose(evidence, now) → Autopsy`. Sources gather an `Evidence` snapshot. The same snapshot format is used for live
requests, recorded fixtures and tests, so every autopsy can be replayed exactly.

```mermaid
flowchart LR
  U[Browser] -->|GET /api/autopsy?repo=| A[api/autopsy.ts]
  A --> C[sources/collect.ts]
  C --> GH[GitHub REST]
  C --> NPM[npm registry]
  C --> OSV[OSV.dev]
  C --> EOL[endoflife.date]
  C -->|Evidence| D[core/diagnose.ts]
  D -->|Autopsy JSON| A
  F[fixtures/evidence/*.json] -->|Evidence| D
```

## Data model (`src/core/types.ts`, zod schemas alongside)
```ts
type RepoRef = { owner: string; repo: string };            // normalized lower-case key + display names

type Evidence = {
  schemaVersion: 1;
  fetchedAt: string;                                       // ISO
  repo: { owner: string; name: string; defaultBranch: string; archived: boolean; stars: number;
          forks: number; openIssues: number; license: string | null; htmlUrl: string };
  lastCommit: { sha: string; date: string; url: string };
  tree: { paths: string[]; truncated: boolean };
  packageJson: { name?: string; engines?: { node?: string }; scripts?: Record<string, string>;
                 dependencies: Record<string, string>; devDependencies: Record<string, string> };
  nvmrc: string | null;
  travisNodeVersions: string[];                            // parsed from .travis.yml node_js
  packages: Record<string, PackageFacts | { missing: true } | { unknown: true }>;
  vulns: Record<string /* name@version */, Advisory[]> | { unknown: true };
  nodeCycles: NodeCycle[] | { unknown: true };
};
type PackageFacts = { versions: Record<string, { published: string; deprecated?: string }>; latest: string };
type Advisory = { id: string; summary: string; severity: 'critical'|'high'|'moderate'|'low'|'unknown'; url: string };
type NodeCycle = { cycle: string; eol: string | false; released: string };

type ResolvedDep = { name: string; range: string; kind: 'prod' | 'dev';
  status: 'resolved' | 'unresolved' | 'missing' | 'unknown';
  version?: string; publishedAfterDeath?: boolean; reason?: string };

type Severity = 'critical' | 'major' | 'minor';
type Finding = { id: string;                               // stable: `${kind}:${package ?? 'repo'}`
  kind: 'runtime-eol'|'deprecated-dependency'|'missing-dependency'|'majors-behind'|
        'vulnerable-dependency'|'dead-ci'|'no-lockfile'|'no-tests';
  severity: Severity; title: string;                       // one plain sentence
  package?: string; evidence: { label: string; value: string; source: string; url: string }[];
  deduction: number };                                     // filled in by score.ts

type Autopsy = { engineVersion: string; repo: Evidence['repo']; timeOfDeath: string; ageDays: number;
  dependencies: ResolvedDep[]; truncated: { skipped: number } | null;
  findings: Finding[]; score: number; verdict: 'Sleeping'|'Dead'|'Long dead'|'Fossilized';
  unknownSections: ('packages'|'vulns'|'nodeCycles')[]; fetchedAt: string };
```

## Core modules
- **repo-ref.ts**: `parseRepoRef(input): Result<RepoRef>`; regex over trimmed input, strips scheme, `www.`, `.git`,
  trailing slashes and deeper paths; validates GitHub name rules (owner `[A-Za-z0-9-]{1,39}`, repo
  `[A-Za-z0-9._-]{1,100}`, not `.` or `..`).
- **era.ts**: `resolveAtDeath(range, facts, deathDate): ResolvedDep`. Uses `semver.maxSatisfying` over the versions
  published on or before death; falls back to `semver.minSatisfying` over all versions with `publishedAfterDeath`.
  `*`, `latest`, `''` become `*`. Non-registry specifiers are detected first (git, http(s), `file:`, `link:`,
  `workspace:`, `npm:` aliases resolve to the aliased package). `includePrerelease` only when the range has one.
- **findings/*.ts**: one detector per kind; each returns findings with `deduction: 0`.
- **node-target.ts**: picks the declared Node target: the minimum version allowed by `engines.node`
  (`semver.minVersion`), else `.nvmrc`, else the lowest `.travis.yml` version; maps its major to a cycle.
- **score.ts**: assigns deductions and computes the score (below).
- **diagnose.ts**: resolves dependencies, runs every detector, scores, sorts, assembles the `Autopsy`.
  `now` is a parameter; `ageDays = floor((now - timeOfDeath) / 1 day)`.

## Scoring formula
Per-finding points: critical 20, major 8, minor 3. Points are summed per kind and capped per kind:
`missing-dependency` 40, `deprecated-dependency` 30, `vulnerable-dependency` 30, `majors-behind` 20,
`runtime-eol` 15, `no-tests` 10, `dead-ci` 5, `no-lockfile` 5. Age penalty: 3 points per full year since death,
capped at 15. `score = max(0, 100 - sum(capped kind totals) - agePenalty)`. When a kind's cap is hit, the deduction
is split across that kind's findings in sort order so the displayed deductions add up exactly to the total.
Verdict bands: 75-100 Sleeping, 45-74 Dead, 15-44 Long dead, 0-14 Fossilized.

## Sources
- Every fetcher: `(ref, deps: { fetch, token?, now }) → Promise<Result<T, SourceError>>` with a 10 s
  `AbortSignal.timeout`, zod validation, and `User-Agent: seance-autopsy`.
- `collect.ts` runs GitHub first (needed for the branch, death date and package.json), then npm with a concurrency
  pool of 8, then OSV `querybatch` (chunks of 100) and `GET /v1/vulns/{id}` for unique IDs (max 50 details;
  the rest keep ID and link only), with endoflife.date in parallel. A failed npm/OSV/endoflife call becomes
  `{ unknown: true }` for that part.
- `.travis.yml` is parsed only for `node_js` (string or list) with a tiny YAML subset parser; anything else ignored.

## API
- `api/autopsy.ts`: validate `repo` with `parseRepoRef` → `collect` → `diagnose(evidence, new Date())` → JSON.
  Errors map to `{ error: { code, message } }` with 400/404/422/503. Success sets the cache header.
- `api/health.ts`: `{ ok: true, engine }`.

## Frontend
- Routes: `/` (hero, input, featured recorded certificate), `/r/:owner/:repo` (live certificate), `*` (not found).
- Recorded snapshots are imported as JSON and passed through the same `diagnose` in the browser with
  `now = fetchedAt`, so recorded and live views share one component: `<Certificate autopsy={...} recorded? />`.
- Loading view lists the four sources; the API is a single call, so the steps advance on a timer and the list
  completes when the response arrives (the copy must not claim per-source progress it doesn't have).

## Correctness properties
Property 1: Repository reference round trip. *For any* valid owner and repo name and any of the accepted URL
decorations, parsing returns the same normalized reference. **Validates: 1.1, 1.3**

Property 2: Invalid input never reaches a source. *For any* string that is not a valid reference, parsing returns an
error. **Validates: 1.2**

Property 3: Era resolution is the maximum pre-death match. *For any* version set with publish dates, range and death
date, a resolved version satisfies the range, and if it is not flagged `publishedAfterDeath` it was published on or
before death and no other satisfying version published on or before death is greater. **Validates: 3.1, 3.2**

Property 4: Prerelease exclusion. *For any* range without a prerelease tag, the resolved version is never a
prerelease. **Validates: 3.5**

Property 5: Score bounds and monotonicity. *For any* list of findings, the score is in [0, 100], and adding a finding
never increases the score. **Validates: 5.1**

Property 6: Deductions add up. *For any* autopsy, `100 - sum(finding deductions) - agePenalty`, floored at 0, equals
the score. **Validates: 5.1**

Property 7: Verdict matches band. *For any* score, the verdict is the band containing it. **Validates: 5.2**

Property 8: Determinism and order independence. *For any* evidence, permuting the insertion order of dependencies
and packages yields an identical autopsy. **Validates: 4.10, 6.4**

Property 9: Every finding has evidence. *For any* evidence, every finding has at least one evidence item with a
non-empty source and an `https://` URL. **Validates: 4.9**

Property 10: Truncation is exact. *For any* package.json with n dependencies, the analyzed count is `min(n, 150)`,
production dependencies come first, and `truncated.skipped = max(0, n - 150)`. **Validates: 2.2, 2.3**

## Error handling
| Case | Response |
|---|---|
| Invalid reference | 400, Requirement 1.2 message |
| Private or missing repo | 404, Requirement 2.6 message |
| No root package.json | 422, Requirement 2.7 message |
| GitHub rate limit (403/429 with `x-ratelimit-remaining: 0`) | 503 with reset time |
| npm / OSV / endoflife failure | 200 partial autopsy, `unknownSections` set |
| Malformed package.json | 422 "package.json at the repository root is not valid JSON." |

## Testing strategy
Property tests for Properties 1-10 (fast-check, shared arbitraries in `src/core/test-arbitraries.ts`); example tests
per detector; fetcher tests on recorded HTTP responses in `fixtures/http/`; `npm run fixtures:check` regression over
`fixtures/evidence/`.
