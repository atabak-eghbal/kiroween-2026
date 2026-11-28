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
type RepoRef = { owner: string; repo: string };            // casing as typed; repoKey(ref) gives the lower-case key
type Result<T, E = string> = { ok: true; value: T } | { ok: false; error: E };

type Evidence = {
  schemaVersion: 1;
  fetchedAt: string;                                       // ISO
  repo: { owner: string; name: string; defaultBranch: string; archived: boolean; stars: number;
          forks: number; openIssues: number; license: string | null; htmlUrl: string };
  lastCommit: { sha: string; date: string; url: string };
  tree: { paths: string[]; truncated: boolean };            // truncated => 'tree' is an unknown section (4.12)
  packageJson: { name?: string; engines?: { node?: string }; scripts?: Record<string, string>;
                 dependencies: Record<string, string>; devDependencies: Record<string, string> };
  nvmrc: string | null;
  travisNodeVersions: string[];                            // parsed from .travis.yml node_js
  packages: Record<string, PackageFacts | { missing: true } | { unknown: true }>;
  vulns: Record<string /* name@version */, Advisory[]> | { unknown: true };
  nodeCycles: NodeCycle[] | { unknown: true };
  lockfile?: { file: 'package-lock.json' | 'yarn.lock'; versions: Record<string /* direct dependency name */, string> }
           | { unknown: true };                            // optional: snapshots recorded before it existed stay valid (2.13)
};
type PackageFacts = { versions: Record<string, { published: string; deprecated?: string }>; latest: string };
type Advisory = { id: string; summary?: string /* only when OSV details were fetched */; severity: 'critical'|'high'|'moderate'|'low'|'unknown'; url: string };
type NodeCycle = { cycle: string; eol: string | false; released: string };

type ResolvedDep = { name: string; range: string; kind: 'prod' | 'dev';
  status: 'resolved' | 'unresolved' | 'missing' | 'unknown';
  version?: string; publishedAfterDeath?: boolean; reason?: string;
  versionSource?: 'locked' | 'estimated' };                // set when status is 'resolved'; absent in autopsies cached earlier (read as estimated)

type Severity = 'critical' | 'major' | 'minor';
type Finding = { id: string;                               // stable: `${kind}:${package ?? 'repo'}`
  kind: 'runtime-eol'|'obsolete-node-floor'|'deprecated-dependency'|'missing-dependency'|'majors-behind'|
        'vulnerable-dependency'|'dead-ci'|'no-lockfile'|'no-tests';
  severity: Severity; title: string;                       // one plain sentence
  package?: string; evidence: { label: string; value: string; source: string; url: string }[];
  deduction: number };                                     // filled in by score.ts

type Autopsy = { engineVersion: string; repo: Evidence['repo']; timeOfDeath: string; ageDays: number;
  dependencies: ResolvedDep[]; truncated: { skipped: number } | null;
  findings: Finding[]; agePenalty: number;                 // shown as its own line (5.1)
  score: number; verdict: 'Sleeping'|'Dead'|'Long dead'|'Fossilized';
  unknownSections: ('packages'|'vulns'|'nodeCycles'|'tree')[];
  packageManager: 'npm' | 'yarn' | 'pnpm';                 // from the root lockfile in evidence.tree.paths (4.13)
  commit?: { sha: string; url: string };                    // last commit (its date is timeOfDeath); optional for cached autopsies
  fetchedAt: string };
```

## Core modules
- **repo-ref.ts**: `parseRepoRef(input): Result<RepoRef>`; regex over trimmed input, strips scheme, `www.`, `.git`,
  trailing slashes and deeper paths; validates GitHub name rules (owner `[A-Za-z0-9-]{1,39}`, repo
  `[A-Za-z0-9._-]{1,100}`, not `.` or `..`). It keeps the casing as typed; `repoKey(ref)` returns the lower-case
  `owner/repo` key used for caching and comparison. `Result` is `{ ok: true, value } | { ok: false, error: string }`.
- **era.ts**: `resolveAtDeath(dep: { name, range, kind }, facts: PackageFacts | { missing: true } | { unknown: true },
  deathDate): ResolvedDep`. Uses `semver.maxSatisfying` over the versions published on or before death; falls back to
  `semver.minSatisfying` over all versions with `publishedAfterDeath`. `*`, `latest`, `''` become `*`.
  `registryTarget(name, specifier)` runs first and decides what to look up: git, GitHub shorthand (`user/repo`),
  http(s), `file:`, `link:`, `workspace:`, `portal:` and local paths are non-registry (unresolved with a reason, no
  registry fetch); `npm:` aliases map to the aliased package, and a resolved alias carries the reason
  `alias of <pkg>`. Non-`latest` dist-tags, invalid ranges and ranges with no satisfying version are `unresolved`.
  `includePrerelease` only when the range has one.
- **lockfile.ts**: pure parsers, `parseLockfile(file, text, declared): Record<string, string> | null`, where `declared`
  is the list of `{ name, range }` direct dependencies. `package-lock.json` (JSON, zod-validated loosely): lockfile
  version 2 and 3 read `packages["node_modules/<name>"].version`, version 1 (and the legacy `dependencies` map of v2)
  reads `dependencies[name].version`. `yarn.lock` v1: a hand-written block parser. An entry header is a
  comma-separated list of `name@specifier` keys (optionally quoted); the entry whose keys include
  `<name>@<declared range>` gives the `version "x.y.z"` line. A file with a `__metadata:` header (Yarn 2+) returns
  `null`. Only versions that `semver.valid` accepts are kept (git and `file:` entries are dropped). Returns `null` when
  the text is not a supported lockfile.
- **era.ts** `resolveAtDeath(dep, facts, deathDate, locked?)`: when `locked` is a valid version and the dependency
  resolves from the registry (facts present), the result is `resolved` with `version = locked`,
  `versionSource: 'locked'` and `publishedAfterDeath` taken from the publish date when known. Otherwise the
  estimate above, `versionSource: 'estimated'`. `collect.ts` and `diagnose.ts` call the same function, so the OSV
  queries and the findings always use the same version.
- **findings/*.ts**: one detector per kind, `detect(evidence, ctx): Finding[]`, each returning findings with
  `deduction: 0`. `ctx = { now: Date, timeOfDeath, dependencies: ResolvedDep[] }` holds the analyzed, era-resolved
  dependencies. `packages` is keyed by registry package name (the aliased package for `npm:` specifiers) and `vulns`
  by `<registry name>@<version>`. `no-lockfile` only counts lockfiles at the repository root. Shared evidence-link
  helpers live in `findings/shared.ts`. Evidence links point at the last commit SHA, not the branch. `vulnerable-dependency`, `deprecated-dependency` and
  `majors-behind` end their evidence with a "Version analyzed" item (`shared.versionItem`): locked versions cite the
  lockfile (`yarn.lock`, `package-lock.json`) at the last commit, estimated ones the declared range (3.8).
- **node-target.ts**: picks the declared Node target: the minimum version allowed by `engines.node`
  (`semver.minVersion`), else `.nvmrc`, else the lowest `.travis.yml` version; maps its major to a cycle. An
  `engines.node` whose minimum is `0.0.0` (`*`, `>=0`) allows every version and is flagged `unconstrained`: no target.
- **node-target.ts** also assesses the target (`assessNodeTarget`). Supported release lines are the endoflife.date
  cycles of Node.js 4 and later whose end of life is `false` or after now. For `engines.node`, a range that no supported
  line satisfies (`semver.intersects(range, '<cycle>.x')`) is `runtime-eol`; a range that some supported line satisfies
  but whose minimum is end of life is `obsolete-node-floor`. `.nvmrc` pinning an end-of-life version, or every
  `.travis.yml` entry end of life (an alias such as `node` counts as current), is `runtime-eol`. Versions below 4
  (`OLDEST_LISTED_NODE_MAJOR = 4`) are end of life by a fixed rule. When the cycle data is unknown, only the fixed rule
  applies: a range that allows no version from 4 on is `runtime-eol`; everything else reports nothing.
- **findings/runtime-eol.ts**: reports the `runtime-eol` assessment. Its evidence has the declared target (file link at
  the last commit), an end-of-life statement linking `https://endoflife.date/nodejs`, and, when the cycle data is known,
  the supported release lines.
- **findings/obsolete-node-floor.ts**: reports the `obsolete-node-floor` assessment (minor): the declared range and
  the end-of-life statement for its minimum, linking `https://endoflife.date/nodejs`.
- **package-manager.ts**: `detectPackageManager(treePaths)`: root `pnpm-lock.yaml` is pnpm, else root `yarn.lock` is
  yarn, else npm (a truncated tree can hide a lockfile; npm is then the default). `diagnose` stores the result as
  `autopsy.packageManager`. The revival kit reads it from the autopsy, so the browser needs no tree.
- **score.ts**: assigns deductions and computes the age penalty and the score (below).
- **diagnose.ts**: resolves dependencies, runs every detector, scores, sorts, assembles the `Autopsy`.
  `now` is a `Date` parameter (clamped so `ageDays` is never negative); `ageDays = floor((now - timeOfDeath) / 1 day)`.

## Scoring formula
Per-finding points: critical 20, major 8, minor 3. Points are summed per kind and capped per kind:
`missing-dependency` 40, `deprecated-dependency` 30, `vulnerable-dependency` 30, `majors-behind` 20,
`runtime-eol` 15, `obsolete-node-floor` 5, `no-tests` 10, `dead-ci` 5, `no-lockfile` 5. Age penalty: 3 points per full year (365 days) since death,
capped at 15; it is reported as its own line (`agePenalty`), not attached to a finding (Requirement 5.1). `score = max(0, 100 - sum(capped kind totals) - agePenalty)`. When a kind's cap is hit, the deduction
is assigned greedily across that kind's findings in sort order (earlier findings keep full points, later ones get the
remainder) so the displayed deductions add up exactly to the total.
Verdict bands: 75-100 Sleeping, 45-74 Dead, 15-44 Long dead, 0-14 Fossilized.

## Severity table (Requirement 4.11)
| Kind | Severity |
|---|---|
| `runtime-eol` | major |
| `missing-dependency` | critical |
| `deprecated-dependency` | critical if the package's latest version is also deprecated, else major |
| `majors-behind` | minor for 1-2 majors, major for 3 or more |
| `vulnerable-dependency` | critical if any advisory is critical; minor if every advisory is low; otherwise major |
| `obsolete-node-floor`, `dead-ci`, `no-lockfile`, `no-tests` | minor |

Findings are sorted by severity (critical, major, minor), then kind, then package name; kind and name compare by plain
code-unit order (Requirement 4.10). When the tree is truncated, `dead-ci` and `no-lockfile` are not reported and
`'tree'` is added to `unknownSections` (4.12).

## Sources
- Every fetcher: `(ref, deps: { fetch, token?, now }) → Promise<Result<T, SourceError>>` with a 10 s
  `AbortSignal.timeout`, zod validation, and `User-Agent: seance-autopsy`.
- `collect.ts` runs GitHub first (needed for the branch, death date and package.json), then npm with a concurrency
  pool of 8, then OSV `querybatch` (chunks of 100) and `GET /v1/vulns/{id}` for unique IDs (max 50 details;
  the rest keep ID and link only), with endoflife.date in parallel. A failed npm/OSV/endoflife call becomes
  `{ unknown: true }` for that part.
- Collection has an overall 40 s budget (Requirement 2.8). When it runs out, dependencies not yet fetched are stored as
  `{ unknown: true }` and the autopsy is still returned with HTTP 200.
- **Lockfile.** `fetchGithub` reads the lockfile of the detected package manager (root `yarn.lock` when the root has
  one, else root `package-lock.json`; none for pnpm) with the same `getFileText` (so a file over 1 MB falls back to
  the raw media type) and returns its text, or `{ unknown: true }` when the read fails, or `null` when there is none.
  On a truncated tree both names are tried. `collect.ts` hands the text to `parseLockfile` with the analyzed
  dependencies and stores only the locked versions of direct dependencies (the evidence stays small). Text over
  20 MB, a parse failure or an unsupported format becomes `{ unknown: true }`; none of these fails the autopsy.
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

Property 11: Node targets below 4 are end of life. *For any* declared target below Node.js 4 (in `engines.node`,
`.nvmrc` or `.travis.yml`), whatever the endoflife.date data, a `runtime-eol` finding exists whose evidence names the
declared target and links `https://endoflife.date/nodejs`, provided no supported release is allowed (for
`engines.node`: the range is bounded below 4); for targets of 4 and later no finding appears unless the cycle data
gives a past end-of-life date. **Validates: 4.1**

Property 11a: Runtime and floor are exclusive. *For any* evidence, `runtime-eol` and `obsolete-node-floor` never both
appear, and whenever `runtime-eol` appears no supported release cycle satisfies the declared target (the `engines.node`
range, or the `.nvmrc` pin). **Validates: 4.1, 4.1a**

Property 12: Package manager detection. *For any* list of tree paths, detection returns pnpm when the root has
`pnpm-lock.yaml`, else yarn when it has `yarn.lock`, else npm, and `diagnose` reports that value as
`autopsy.packageManager`. **Validates: 4.13**

Property 13: Locked versions win. *For any* evidence whose lockfile has a valid version for a registry dependency whose
registry data was fetched, the resolved version equals the locked one and `versionSource` is `locked`; for every
other resolved dependency the version equals the era-resolved estimate and `versionSource` is `estimated`. The OSV
query keys that `collect` builds equal the keys `diagnose` reads. **Validates: 3.6, 3.7**

Property 14: Lockfile parsing round trip. *For any* map of dependency names to versions, a generated `package-lock.json`
(versions 1, 2 and 3) and a generated Yarn 1 `yarn.lock` parse back to the same map; text that is not a supported
lockfile (Yarn 2+ `__metadata`, invalid JSON, a JSON array) returns `null`. **Validates: 2.13**

## Error handling
| Case | Response |
|---|---|
| Invalid reference | 400, Requirement 1.2 message |
| Private or missing repo | 404, Requirement 2.6 message |
| No root package.json | 422, Requirement 2.7 message |
| GitHub rate limit (403/429 with `x-ratelimit-remaining: 0`) | 503 with reset time |
| npm / OSV / endoflife failure, or the 40 s collection budget runs out (2.8) | 200 partial autopsy, affected sections or dependencies unknown |
| Lockfile missing, unreadable or unsupported (2.13) | 200, versions estimated, no error |
| Malformed package.json (2.10) | 422 "package.json at the repository root is not valid JSON." |
| GitHub fails or times out, not rate limit or 404 (2.11) | 503 "GitHub did not respond. Try again in a minute." |
| No commits (2.12) | 422 "This repository has no commits, so there is no time of death." |
| Missing or invalid `repo` parameter (6.6) | 400, Requirement 1.2 message |
| Any failed request (6.5) | JSON `{ "error": { "code", "message" } }`, not cached, never a 500 for a data-source failure |

## Testing strategy
Property tests for Properties 1-14 and 11a (fast-check, shared arbitraries in `src/core/test-arbitraries.ts`); example tests
per detector; fetcher tests on recorded HTTP responses in `fixtures/http/`; `npm run fixtures:check` regression over
`fixtures/evidence/`.
