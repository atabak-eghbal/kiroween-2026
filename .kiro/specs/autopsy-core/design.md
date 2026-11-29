# Design: autopsy-core

## Overview
Three layers with one-way dependencies: `api/` → `src/sources/` → `src/core/`. The core is a pure function
`diagnose(evidence, now) → Autopsy`. Sources gather an `Evidence` snapshot. The same snapshot format is used for live
requests, recorded fixtures and tests, so every autopsy can be replayed exactly.

```mermaid
flowchart LR
  U[Browser] -->|GET /api/autopsy?repo=| A[api/autopsy.ts]
  A -->|parseProjectInput| P[core/project-input.ts]
  A --> C[sources/collect.ts]
  C -->|npm input only| NR[npm registry: repository]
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
- **project-input.ts**: `parseProjectInput(input): Result<ProjectInput, InputError>` where
  `ProjectInput = { kind: 'github'; ref: RepoRef } | { kind: 'npm'; name: string }` and
  `InputError = { code: 'invalid_repo' | 'owner_only' | 'unsupported_host' | 'invalid_npm'; message: string }`. It
  implements the input contract below on the raw string (no URL parser, so `..`, controls and backslashes cannot be
  rewritten before validation). It also exports `parseNpmName(name)`, `npmPackageUrl(name)` (the canonical npm
  package-page URL sent to the API) and `apiRepoParam(input)` (`repoKey` for GitHub, the canonical URL for npm).
- **repo-ref.ts**: `parseRepoRef(input): Result<RepoRef>` is the GitHub-only wrapper over the same grammar. It keeps
  the `RepoRef` contract for the badge handler, the fixture recorder and `/r/:owner/:repo`, and rejects every npm
  form. It keeps the casing as typed; `repoKey(ref)` returns the lower-case `owner/repo` key used for caching and
  comparison. `Result` is `{ ok: true, value } | { ok: false, error: string }`.
- **npm-repository.ts**: `parseRepositoryDeclaration(declaration: unknown)` turns a registry `repository` value into a
  GitHub pair plus an optional normalized directory, or one of `npm_repository_missing`, `npm_repository_unsupported`
  (with the GitLab, Bitbucket or hostname label) and `npm_repository_invalid`. Strings go through the GitHub grammar
  of `project-input.ts`, so a repository field containing `morgan` can never trigger a second npm lookup. It also
  holds the plain messages of the `npm_*` error codes.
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

## Input contract
Applies to the `repo` parameter and to the form. Trim surrounding whitespace, then accept 1-2,048 characters
(`string.length`, after the outer query parameter is decoded). Reject embedded whitespace, controls and backslashes.
Recognize explicit hosts and transports before shorthand; once a form is recognized, an error in that form ends
classification (`github.com/owner` never becomes an npm lookup).

**GitHub.** Accepted: `owner/repo`; `[http(s)://]github.com/owner/repo` (also `www.github.com`, `m.github.com`, host and
scheme case-insensitive); `git@github.com:owner/repo`; `ssh://git@github.com/...`, `git+ssh://git@github.com/...`;
`git+https://`, `git://` and `github:owner/repo`. Strip one case-insensitive terminal `.git` from the repository
segment; discard a trailing slash, query and fragment; preserve other suffixes such as `.js`. For web links and bare
pairs everything after the repository segment is discarded (`/tree/<ref>/<path>`, `/blob/...`, `/issues/1`); clone
transports accept only the pair with those decorations. Owner grammar `[A-Za-z0-9-]{1,39}`, repository grammar
`[A-Za-z0-9._-]{1,100}` (after `.git`), never `.`, `..` or a result ending in `.git`. Rejected as `invalid_repo`:
percent-encoded identity separators, empty identity segments, userinfo other than the SSH `git@`, explicit ports,
unsupported schemes, local paths, pasted commands. A single hosted owner, `owner/` or `github.com/orgs/<owner>` is
`owner_only`; a bare `expressjs` is an npm candidate; known host tokens such as `github.com` alone are
`invalid_repo`. A recognizable other host (`gitlab.com/o/r`, `https://github.com.example.org/o/r`) is
`unsupported_host`.

**npm.** Accepted: `morgan`, `socket.io`, `@scope/name` (`a/b` is GitHub, `@a/b` is npm); a package page on exactly
`npmjs.com`, `www.npmjs.com`, `npmjs.org` or `www.npmjs.org` (http, https or no scheme) with `/package/<name>`,
the literal scoped path or its once-encoded spelling (`%40scope%2Fname`), optionally `/v/<version>` (an exact version
accepted by `semver.valid`, discarded after classification), trailing slash, query and fragment. Name components use
ASCII letters, digits, `.`, `_`, `-`; at most 214 characters including `@` and `/`; unscoped names do not start with
`.` or `_`; scoped components are non-empty and not `.` or `..`; `node_modules` and `favicon.ico` are reserved
(case-insensitive). Uppercase is preserved. Rejected as `invalid_npm`: `name@version`, ranges, tags, `npm install ...`,
bare `@scope`, search or account pages, tarball and raw registry URLs, malformed or double encoding.

**Resolution.** An npm version page identifies the package; a GitHub tree link identifies the repository. Both examine
the root at the latest commit of the default branch.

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
- `collect.ts` creates the 40 s budget signal once. For npm input it first resolves the package to a repository (one
  registry `GET` using `packumentUrl(name)`, `Accept: application/json`, no GitHub token), then runs GitHub (needed
  for the branch, death date and package.json), then npm with a concurrency
  pool of 8, then OSV `querybatch` (chunks of 100) and `GET /v1/vulns/{id}` for unique IDs (max 50 details;
  the rest keep ID and link only), with endoflife.date in parallel. A failed npm/OSV/endoflife call becomes
  `{ unknown: true }` for that part.
- **npm target resolution** (`fetchNpmRepository` in `sources/npm.ts`). A dedicated Zod projection of the full
  metadata (`dist-tags`, `versions`, `time`, `repository`); `fetchPackageFacts` keeps its own projection and its
  404 semantics for dependencies. Selection: `versions[dist-tags.latest].repository` when that manifest declares it
  (not `undefined` or `null`), else top-level `repository`; the chosen declaration is one unit and a present but
  unusable one returns its own error. Never read `homepage`, `bugs`, the scope or the name; never fetch a URL from
  the metadata. A non-root directory (anything but absent, `""`, `"."`, `"./"`) returns `npm_subdirectory` before any
  GitHub call. For a root declaration, `fetchGithub` is called with the expected package name and returns
  `root-mismatch` when the root `package.json` has no `name` or a different one (npm input only; direct GitHub
  input still examines whatever root there is). A registry 404, 410 or unpublished record (`time.unpublished` or no
  versions) is `npm_not_found`; 429, other statuses, timeouts and unreadable bodies are `npm_unavailable`.
- Collection has an overall 40 s budget (Requirement 2.8), shared by npm resolution and everything after it. When it runs out, dependencies not yet fetched are stored as
  `{ unknown: true }` and the autopsy is still returned with HTTP 200.
- **Lockfile.** `fetchGithub` reads the lockfile of the detected package manager (root `yarn.lock` when the root has
  one, else root `package-lock.json`; none for pnpm) with the same `getFileText` (so a file over 1 MB falls back to
  the raw media type) and returns its text, or `{ unknown: true }` when the read fails, or `null` when there is none.
  On a truncated tree both names are tried. `collect.ts` hands the text to `parseLockfile` with the analyzed
  dependencies and stores only the locked versions of direct dependencies (the evidence stays small). Text over
  20 MB, a parse failure or an unsupported format becomes `{ unknown: true }`; none of these fails the autopsy.
- `.travis.yml` is parsed only for `node_js` (string or list) with a tiny YAML subset parser; anything else ignored.

## API
- `api/autopsy.ts`: validate `repo` (zod) and classify it with `parseProjectInput` → `collectProject` →
  `diagnose(evidence, new Date())` → JSON. Errors map to `{ error: { code, message } }` with 400/404/422/503 and
  `Cache-Control: no-store`. Success sets the cache header. The browser builds the query with `URLSearchParams`.
- `api/health.ts`: `{ ok: true, engine }`.

## Frontend
- Routes: `/` (hero, input, featured recorded certificate), `/r/:owner/:repo` (live certificate for a GitHub pair),
  `/p?name=<encoded npm name>` (live certificate for an npm package, rendered from the one API response with
  `autopsy.repo` for its GitHub links), `*` (not found). Both live routes share one run component (one same-origin
  request per attempt, aborted when the route changes) and support direct opening, refresh and retry.
- `SearchForm` classifies with `parseProjectInput` and navigates to `/r/<owner>/<repo>` or `/p?name=...`. Errors
  use `lib/guidance.ts` (headline and next action per error code); the plain message comes from the classifier or the
  API. The field stays editable; `ErrorBanner` shows a subject label (`GitHub · owner/repo`, `npm · name`) when
  classification succeeded and an edit action for permanent errors.
- Recorded snapshots are imported as JSON and passed through the same `diagnose` in the browser with
  `now = fetchedAt`, so recorded and live views share one component: `<Certificate autopsy={...} recorded? />`.
- Loading view lists the four sources; the API is a single call, so the steps advance on a timer and the list
  completes when the response arrives (the copy must not claim per-source progress it doesn't have).

## Correctness properties
Property 1: GitHub round trip (revised). *For every* valid pair and applicable decoration, classification gives the
same pair with typed casing. Serializing and reparsing its key gives the same lowercase identity.
**Validates: 1.1, 1.3, 1.5**

Property 2: Invalid input makes zero requests (revised). *For every* input outside both grammars, form and API agree
on the failure code. The form stays put and an API fetch spy records zero calls. **Validates: 1.2, 6.6, 8.4**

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

Property 15: npm identity and disambiguation. *Every* accepted spelling of the same npm name yields the same exact name
and registry URL. For valid overlapping components, `a/b` always yields GitHub and `@a/b` always yields npm.
**Validates: 1.4, 1.5, 2.14**

Property 16: Equivalent source evidence. Given a matching root manifest, the same GitHub responses and a fixed clock,
an npm alias and its direct GitHub pair produce identical autopsy JSON. The only additional source request is the
initial registry `GET`. **Validates: 2.14, 6.1, 6.4**

Property 17: Resolution stops at the failing stage. For each registry failure, unsupported host or declared
subdirectory, the request trace ends before GitHub. For a root-name mismatch it ends before dependency analysis. Each
result has the specified status, code and message. **Validates: 2.6-2.8, 2.15, 2.16, 6.5**

Property 18: One deadline. With injected delayed responses, time spent resolving npm reduces the budget available to
GitHub and optional sources. Expiry during required resolution gives 503. Expiry during optional dependency collection
gives 200 with unknown evidence. **Validates: 2.8, 2.14**

The GitHub-only parser keeps its slashless rejection tests. The combined classifier does not assume that every
slashless string is invalid: `nonsense` is a legitimate npm lookup.

## Error handling
Every API error is `{ "error": { "code", "message" } }` with `Cache-Control: no-store`. The message column is exact;
`{x}` is a validated name, pair, safe directory text or parsed hostname, never a raw URL, userinfo, query or fragment.
`src/web/lib/guidance.ts` owns the headline and next action of each code.

| HTTP / code | Plain message | Headline → next action |
|---|---|---|
| 400 `invalid_repo` | `Enter a GitHub repository or an npm package.` For overflow: `The project reference exceeds 2,048 characters.` | **That is not a grave I recognize.** → `Try github.com/owner/repo or an npm package like morgan.` |
| 400 `owner_only` | `Séance found the GitHub owner “{owner}” and needs a repository name.` | **One name short of a séance.** → `Copy a repository link from that account, like github.com/expressjs/morgan.` |
| 400 `unsupported_host` | `Séance cannot read repository links from “{host}”.` | **The trail leaves GitHub.** → `Paste a public GitHub repository, like github.com/owner/repo, or enter its npm package name.` |
| 400 `invalid_npm` | `Séance could not read an npm package name from this input.` | **The package label is smudged.** → `Try morgan, @scope/name, or npmjs.com/package/morgan.` |
| 404 `npm_not_found` | `The public npm registry has no published package named “{name}”.` | **No package by that name.** → `Check the package spelling, or paste its GitHub link, like github.com/owner/repo.` |
| 422 `npm_repository_missing` | `The npm package “{name}” does not list a source repository.` | **The trail goes cold.** → `If you know its public GitHub repository, paste it directly, like github.com/owner/repo.` |
| 422 `npm_repository_unsupported` | GitLab: `The npm package “{name}” lists GitLab as its source host.` Bitbucket: `The npm package “{name}” lists Bitbucket as its source host.` Other: `The npm package “{name}” lists “{host}” as its source host.` | **The trail leaves GitHub.** → `If the project has a public GitHub mirror, paste it directly, like github.com/owner/repo.` |
| 422 `npm_repository_invalid` | `The npm package “{name}” lists repository information that Séance could not read.` | **The address is smudged.** → `Paste the project’s public GitHub repository, like github.com/owner/repo.` |
| 422 `npm_subdirectory` | `The npm package “{name}” lists “{directory}” inside “{owner}/{repo}”, and Séance currently examines repository roots.` | **One room in a larger crypt.** → `To examine the whole repository, enter {owner}/{repo}.` |
| 422 `npm_root_mismatch` | `The root package.json in “{owner}/{repo}” does not identify the npm package “{name}”.` | **A different name on the headstone.** → `To examine the whole repository, enter {owner}/{repo}.` |
| 404 `not_found` | `The GitHub repository “{owner}/{repo}” is private or does not exist.` | **This repo has crossed over… or never existed.** → `Check the owner and repository names, or try github.com/expressjs/morgan.` |
| 422 `no_package_json` | `Séance examines npm (JavaScript) projects; this repository has no package.json at its root.` | **Nothing here to resurrect.** → `Try a repository with a root package.json, like github.com/expressjs/morgan.` |
| 503 `npm_unavailable` | `Séance could not retrieve repository information for “{name}” from the npm registry.` | **The registry is quiet.** → `Try the same package again in a minute, or paste its GitHub repository directly.` |

With only the two-field API response, the two "examine the whole repository" actions read "To examine the whole
repository, paste the owner/repo shown above."; guidance accepts the validated pair as typed context when the web
layer has it. The browser never parses a sentence to build a link. `npm_unavailable` is retryable; permanent input,
missing-project and unsupported-project errors get an edit action.

Other cases:

| Case | Response |
|---|---|| GitHub rate limit (403/429 with `x-ratelimit-remaining: 0`) | 503 with reset time |
| npm / OSV / endoflife failure, or the 40 s collection budget runs out (2.8) | 200 partial autopsy, affected sections or dependencies unknown |
| Lockfile missing, unreadable or unsupported (2.13) | 200, versions estimated, no error |
| Malformed package.json (2.10) | 422 "package.json at the repository root is not valid JSON." |
| GitHub fails or times out, not rate limit or 404 (2.11) | 503 "GitHub did not respond. Try again in a minute." |
| No commits (2.12) | 422 "This repository has no commits, so there is no time of death." |
| Missing or syntactically invalid `repo` parameter (6.6) | 400, Requirement 1.2 code and message |
| Any failed request (6.5) | JSON `{ "error": { "code", "message" } }`, not cached, never a 500 for a data-source failure |

## Testing strategy
Property tests for Properties 1-18 and 11a (fast-check, shared arbitraries in `src/core/test-arbitraries.ts`); example tests
per detector; fetcher tests on recorded HTTP responses in `fixtures/http/`; `npm run fixtures:check` regression over
`fixtures/evidence/`.
