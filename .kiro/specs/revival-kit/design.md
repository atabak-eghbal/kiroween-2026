# Design: revival-kit

## Overview
The kit is a pure function of the `Autopsy`: `buildKit(autopsy, options) → Kit`. The browser calls it on the autopsy
it already holds and zips the result with `fflate`; no server call is involved. The badge is the only server part: a
thin handler that reuses the `/api/autopsy` pipeline and a pure SVG renderer. Dependencies stay one-way:
`web/` and `api/` → `src/core/`.

```mermaid
flowchart LR
  A[Autopsy JSON] --> G[core/kit/availability.ts]
  G -->|ready or confirmed| B[core/kit/build-kit.ts]
  B -->|Kit: path → content| Z[web/kit/zip.ts fflate]
  Z -->|Blob| D[Download button]
  A --> S[core/badge.ts renderBadge, badgeMarkdown]
  U[GET /api/badge] --> C[sources/collect.ts] --> X[core/diagnose.ts] --> S
  S --> V[SVG response]
```

## Layout (additions to `structure.md`)
```
api/badge.ts                 GET /api/badge?repo=owner/name
src/core/
  badge.ts                   renderBadge(score, verdict), unknownBadge(), badgeMarkdown(...)
  kit/
    build-kit.ts             buildKit(autopsy, options) -> Kit
    availability.ts          kitAvailability(autopsy), unknown-section wording
    plan.ts                  Autopsy -> ordered RevivalTask[] (grouping and sorting)
    replacements.ts          curated replacement table
    render-spec.ts           requirements.md, design.md, tasks.md text
    render-steering.ts       revival-policy.md
    render-hooks.ts          .kiro/hooks/*.json files (current v1 format)
    hook-schema.ts           zod schema of a hook file (used by tests)
    package-manager.ts       install/test commands per package manager (detection is in core/package-manager.ts)
    options.ts               TARGET_NODE_LTS, resolveOptions
    types.ts                 Kit, KitOptions, RevivalTask, Availability
    paths.ts                 isSafeKitPath
src/web/kit/                 zip.ts (fflate), KitPanel.tsx (button, how-to panel, confirmation), BadgeSnippet.tsx
```
`structure.md` is updated in the same change that adds these folders.

## Data model
```ts
type Kit = Readonly<Record<string, string>>;            // kit path -> UTF-8 text; keys are inserted in sorted order

type PackageManager = 'npm' | 'pnpm' | 'yarn';
type KitOptions = {
  targetNode?: number;                                  // Node.js LTS major for the bump and CI; defaults to TARGET_NODE_LTS (24)
  replacements?: Record<string, Replacement>;           // defaults to the curated table
};
type Replacement = { to: string; hint: string };        // e.g. { to: 'sass', hint: 'Same API for most projects; replace require("node-sass") with require("sass").' }

type TaskGroup = 'baseline' | 'safety-net' | 'runtime' | 'replace' | 'vulnerable' | 'major' | 'ci' | 'lockfile';
type RevivalTask = { n: number; group: TaskGroup; title: string; body: string[];
  findingIds: string[];                                 // empty for the baseline task only
  requirement: number };                                // requirement = number in the generated requirements.md

type Availability =
  | { status: 'ready' }
  | { status: 'needs-confirmation'; unknown: UnknownSection[] };
```
`TARGET_NODE_LTS` is a constant (24) in the core, not read from the clock or the network (the core is pure). It stays
a constant by decision: the API and UI pass nothing, so the kit always uses it, and bumping it is a code change that
regenerates every kit and the expected kits in `fixtures/kits/`.

**Package manager.** The kit reads `autopsy.packageManager`, which `diagnose` detects from the evidence tree
(`src/core/package-manager.ts`: root `pnpm-lock.yaml` is pnpm, else root `yarn.lock` is yarn, else npm; only
root-level paths count, as in the `no-lockfile` detector). The autopsy schema defaults a missing field to `npm`, so an
autopsy cached before the field existed still parses. The commands are npm `npm install --no-audit --no-fund` / `npm test`, pnpm `pnpm install` /
`pnpm test`, yarn `yarn install` / `yarn test`. They appear in the hooks, the policy, the generated `design.md`, every
task's verification step and the CI task. A repository with a `no-lockfile` finding has no lockfile in its tree, so it
is npm by construction.

The earlier gap (the browser holds only the `Autopsy`, which did not carry the tree, so it always got npm) is closed
by the `packageManager` field on the `Autopsy` (autopsy-core requirement 4.13).

## Core modules
- **plan.ts**: `planTasks(autopsy, options): RevivalTask[]`. Turns findings into tasks and sorts them with one
  composite key, so the ordering rule lives in one place:
  `key = [groupRank, kindRank, severityRank, depKindRank, packageName]` with
  `groupRank`: safety-net 0, runtime 1, replace 2, vulnerable 3, major 4, ci 5, lockfile 6 (the baseline task has
  no finding, is not sorted, and is always prepended as task 1);
  `kindRank` (inside replace only): `missing-dependency` 0, `deprecated-dependency` 1;
  `severityRank` (inside vulnerable only): critical 0, major 1, minor 2, elsewhere 0;
  `depKindRank`: `prod` 0, `dev` 1, taken from `autopsy.dependencies` by name (a finding without a matching
  dependency counts as `prod`); non-dependency findings use `''` as package name.
  Names compare by plain code-unit order. Tasks are numbered 1..n after sorting. The baseline task is task 1, so the first finding task is task 2.
  Each finding yields exactly one task, citing its id; the baseline task cites none. Requirement 1 of the generated
  spec is the baseline; requirement numbers of finding kinds start at 2, assigned per present kind in group order
  (see below).
- **replacements.ts**: `REPLACEMENTS`, a frozen table with a hint per entry:
  | Package | Replacement | Hint |
  |---|---|---|
  | `request` | native `fetch` (or `undici` for streams and agents) | Replace `request(opts, cb)` with `await fetch(url, init)`; check redirects, timeouts and streaming. |
  | `request-promise` | native `fetch` | Same as `request`; drop the promise wrapper. |
  | `node-sass` | `sass` | Same API for most uses; change the import and drop native build steps. |
  | `tslint` | `eslint` with `typescript-eslint` | Migrate rules with `tslint-to-eslint-config`. |
  The table is small on purpose (Requirement 4.1). Lookup uses the package name of the finding (`finding.package`).
- **render-spec.ts**: pure string builders.
  - `requirements.md`: introduction (repository, time of death, verdict, score), then Requirement 1 (green baseline,
    always present, cites no finding), then one requirement per present
    finding kind, numbered from 2 in group order: `no-tests`, `runtime-eol`, `missing-dependency`,
    `deprecated-dependency`, `vulnerable-dependency`, `majors-behind`, `dead-ci`, `no-lockfile`. Each has a user
    story, EARS criteria (`WHEN ... THE SYSTEM SHALL ...`), and a line `_Findings: ..._` with the ids.
    Example: `WHEN npm run test is executed, THE SYSTEM SHALL exit with code 0 and run at least one test.`
  - `design.md`: summary, a "Baseline" section (the rule, and a line for Kiro to record the test count and any
    toolchain change; it says "Not yet recorded"), Node target, replacement decisions (table entries or "to be decided by Kiro; record the
    choice here"), "Not examined" list, truncation note, verification commands.
  - `tasks.md`: `- [ ] N. Title` with indented body bullets, then
    `_Requirements: R_` and `_Findings: id, id_` (no findings line on the baseline task). Every task after the
    baseline ends with the verification bullet "Verify: run `<install>` and `<test>`. The test count must equal the
    baseline test count recorded in `design.md`, or you must explain the change. If anything fails, stop and report;
    do not start the next task." with the commands of the detected package manager. The baseline task ends with its
    own verification bullet: on Node.js <target>, a clean install succeeds and the existing tests pass.
- **render-steering.ts**: the fixed policy text; the only inputs are the repository name and the package manager.
  It states that until the baseline task is done the "one major upgrade per task" and "tests pass after each task"
  rules do not apply, that afterwards they apply strictly, and that each later task keeps the baseline test count or
  explains the change.
- **render-hooks.ts**: builds the hook objects for the detected package manager and serializes them with
  `JSON.stringify(obj, null, 2) + '\n'`.
- **availability.ts**: `kitAvailability(autopsy): Availability`; `describeUnknown(sections): string[]` using the plain
  names from Requirement 9.5. Returns `needs-confirmation` when `unknownSections.length > 0`.
- **paths.ts**: `isSafeKitPath(path)`: starts with `.kiro/`, no empty, `.` or `..` segment, no `\`, no NUL. `buildKit`
  Every kit path is a literal constant and repository or package names never become path segments, so user data
  cannot cause an escape; a unit test and Property 2 check every produced key with `isSafeKitPath`.
- **build-kit.ts**: calls the renderers, inserts files in sorted path order and returns the frozen `Kit`.
- **badge.ts**: `renderBadge(score, verdict): string`, `unknownBadge(): string`, `badgeText(score, verdict)`
  (`revivability 62 · Dead`), `badgeMarkdown(origin, owner, repo)`, and `escapeXml`.

## Generated task text by group
| Group | Finding | Task (summary) |
|---|---|---|
| baseline | (none) | **Get the patient breathing: establish a green baseline.** On the target Node.js a clean install succeeds and the existing test suite runs and passes, by the smallest change that works. May replace a dead build or test toolchain (gulp, grunt) with direct package scripts running the same test files, and may upgrade several dev tools together if they only work as a set. Must not delete, skip or weaken tests, nor change library source unless a removed Node API forces it. If already green: confirm and record the test count in `design.md`. If a `no-tests` finding exists: clean install only. |
| safety-net | `no-tests:repo` | Add a minimal smoke test (loads the package entry point, checks the export shape) and a `test` script; confirm it passes on the untouched code. |
| runtime | `runtime-eol:repo` | Set `engines.node` and `.nvmrc` to the target LTS; fix breakage caused by removed Node APIs only. If the baseline already moved to the target Node.js, only confirm `engines.node`, `.nvmrc` and CI. |
| replace | `missing-dependency:<pkg>` | Package no longer in the registry. Find its uses, then replace with the suggested replacement or a maintained alternative. |
| replace | `deprecated-dependency:<pkg>` | Quote the deprecation message; suggested replacement from the table, otherwise choose a maintained one and record it in `design.md`. |
| vulnerable | `vulnerable-dependency:<pkg>` | Upgrade to the smallest version that fixes the listed advisories (IDs and links quoted); no major jump unless required. |
| major | `majors-behind:<pkg>` | Upgrade this one dependency from the version at death to the latest, reading its changelog; skip if already replaced. |
| ci | `dead-ci:repo` | Add `.github/workflows/ci.yml` (checkout, setup-node with the target LTS, the package manager's install, then its test command); remove `.travis.yml`. |
| lockfile | `no-lockfile:repo` | Run `npm install`, commit `package-lock.json`. |
All tasks also carry an evidence line for each evidence item (label, value, source URL).

## Hook file format
Decision (checked against the Kiro hooks documentation, kiro.dev/docs/hooks and /docs/hooks/types, and the installed
Kiro IDE 1.5.49, which labels `.kiro/hooks/*.kiro.hook` files "Legacy hook (.kiro.hook format)" and migrates them): the
kit writes only the current format, `.kiro/hooks/<name>.json`.

```ts
type KiroHookFile = {
  version: 'v1';
  hooks: {
    name: string;
    description: string;                                  // documentation only
    trigger: 'PostFileSave' | 'PostTaskExec';        // PascalCase; the kit uses only these two
    matcher?: string;                                     // file events: regex against the file path
    action: { type: 'command'; command: string } | { type: 'agent'; prompt: string };
    timeout?: number;                                     // seconds, command actions only (default 60)
  }[];
};
```
Trigger names: "after a file is saved" is `PostFileSave` ("File Save" in the docs table, IDE and CLI V3);
"after a spec task finishes" is `PostTaskExec` ("Post Task Execution", IDE and CLI V3).

**CLI conclusion.** The documentation says Kiro CLI V3 loads standalone `.kiro/hooks/*.json` files and lists File Save
and Post Task Execution as supported there ("Activation: Hooks activate automatically when a session starts"). The
`.kiro/agents/revival.json` workaround is therefore dropped; one set of files serves the IDE and CLI V3. CLI 2.x does
not load these files and is not supported by the kit. Task 11 re-verified this headlessly on Kiro CLI 3.7.1: in a scratch copy with a generated kit, `kiro-cli chat --no-interactive --trust-workspace` loaded `revival-verify-on-change.json` and, after the agent wrote a file, ran `npm install --no-audit --no-fund && npm test` (the test script left a proof file). The IDE check is still manual (see tasks.md, task 11).

Files (the package manager shown is npm):
```jsonc
// .kiro/hooks/revival-verify-on-change.json
{ "version": "v1",
  "hooks": [{
    "name": "Revival: install and test on change",
    "description": "Runs install and the tests after package.json or source files are saved.",
    "trigger": "PostFileSave",
    "matcher": "^(?!.*(node_modules|\\.git)/).*(\\.(js|jsx|cjs|mjs|ts|tsx)|package\\.json)$",
    "action": { "type": "command", "command": "npm install --no-audit --no-fund && npm test" },
    "timeout": 600 }] }

// .kiro/hooks/revival-verify-after-task.json
{ "version": "v1",
  "hooks": [{
    "name": "Revival: verify after each task",
    "description": "After a spec task finishes, run install and tests; stop on failure.",
    "trigger": "PostTaskExec",
    "action": { "type": "agent",
                "prompt": "Run `npm install --no-audit --no-fund` and `npm test`. If either fails, fix the cause inside the task you just finished or stop and report. Do not start the next task until both pass." } }] }
```
The matcher is a regex against the saved path (anchoring and relative-versus-absolute form are not documented, so the
pattern works for both). It never selects a lockfile (`package-lock.json`, `yarn.lock`, `pnpm-lock.yaml` do not end in
a source extension or in `package.json`), `node_modules` or `.git` (Requirement 6.6), so an install cannot retrigger
it. A hook that fires on a repository without matching files is harmless.

## Zip and download (browser)
- `src/web/kit/zip.ts`: `buildKitZip(kit): Promise<Uint8Array>` dynamically imports `fflate`, converts each string with
  `strToU8`, and calls `zipSync(files, { level: 6, mtime: new Date(1980, 0, 1) })` so the bytes depend only
  on the kit. The date is built in local time because fflate reads local date fields; a UTC date would fall before 1980
  (an error) in timezones west of UTC, and local midnight gives the same DOS timestamp everywhere. Entries are added in sorted path order.
- `downloadKit(autopsy)`: `buildKit` → `buildKitZip` → `Blob` (`application/zip`) → temporary object URL and `<a download>`
  click, then `URL.revokeObjectURL`. The file name is `${sanitize(repo.name)}-revival-kit.zip`.
- `KitPanel` shows the button, the "How to use it with Kiro" panel and, when the autopsy has unknown sections, an inline
  confirmation (a non-modal region with focus moved to its heading; no focus trap needed). The task count comes from
  `planTasks(autopsy).length`. The spirit-guide ghost may point at the button; its animation stops under reduced
  motion.

Messages (design-system "mischief that guides": headline, one plain sentence, next action):
| Case | Headline | Sentence and action |
|---|---|---|
| Unknown sections | "Some of the evidence is still missing…" | "Séance could not read {names}, so the kit may miss problems. Download anyway, or try the autopsy again in a minute." |
| Zip failed | "The kit refused to leave the crypt." | "Your browser could not build the zip. Reload the page and try again." |
| Badge copy blocked | (inline) | "Your browser blocked copying. Press Ctrl+C to copy the selected text." |

## Badge
- `api/badge.ts`: validate `repo` with `parseRepoRef` (zod for the query parameter, as the other handlers) → `collect` →
  `diagnose(evidence, new Date())` → `renderBadge(score, verdict)`. Errors map to the grey `unknownBadge()` with the
  status and cache header of Requirement 10.5. It imports with `.js` extensions.
- `renderBadge`: a two-part flat SVG (label `revivability`, value `<score> · <verdict>`), widths computed from the text
  length with a fixed per-character estimate (monospace-like, so the output is deterministic and needs no font
  measurement). Colours: Sleeping `#5fd39a` on `#0d0b12` text, Dead `#8a8f5a` on `#0d0b12`, Long dead `#c9772f` on
  `#0d0b12`, Fossilized `#c2413b` on `#efe7d6`; the implementation checks each pair for WCAG AA (4.5:1) in a test and
  adjusts the text colour if one fails. Includes `role="img"`, `aria-label` and `<title>`.
- Snippet: `badgeMarkdown(origin, owner, repo) = [![Séance revivability](${origin}/api/badge?repo=${enc(owner)}/${enc(repo)})](${origin}/r/${enc(owner)}/${enc(repo)})`
  where `enc = encodeURIComponent`.
- The cached badge can lag a day behind the certificate; that is acceptable and stated in the UI as "updates daily".

## Error handling
| Case | Behaviour |
|---|---|
| Autopsy has unknown sections | Confirmation before download (9.2); kit lists "Not examined" (2.7) |
| Truncated autopsy | Download offered directly; kit states skipped count (2.6) |
| No findings | Full file set, empty task list (2.5) |
| Zip build throws | Caught at the edge, message above, certificate stays (7.6) |
| Clipboard blocked | Selected text and hint (11.3) |
| Badge: invalid `repo` | 400, grey SVG, `no-store` (10.5) |
| Badge: repo or source errors | Same grey SVG, status of the autopsy error, `s-maxage=300` (10.5) |

## Correctness properties
Property 1: Determinism. *For any* autopsy and options, two calls of `buildKit` return the same paths with
byte-identical contents, and building the zip twice gives identical bytes. **Validates: 1.2, 1.3, 1.6, 7.4**

Property 2: Paths stay inside `.kiro/`. *For any* autopsy, including repository names and package names with `..`,
`/`, `\`, unicode or very long strings, every kit path satisfies `isSafeKitPath`, and every zip entry name equals a
kit path. **Validates: 1.4, 7.3**

Property 3: Every finding is covered. *For any* autopsy, each finding id appears in the `_Findings: ..._` line of at least
one task of the generated `tasks.md`, and in the generated `requirements.md`. **Validates: 2.2, 3.10**

Property 4: Every task cites an existing finding, except the baseline task. *For any* autopsy, exactly one task of the
generated `tasks.md` (task 1, the baseline) cites no finding; each other task cites at least one finding id; every
cited id belongs to `autopsy.findings`; and every task's cited requirement number exists in the generated
`requirements.md`. **Validates: 3.9, 3.13**

Property 5: Task order respects the rule. *For any* autopsy, parsing the generated `tasks.md` gives groups in
non-decreasing order (a to g); inside group (c) missing before deprecated; inside (d) by severity; inside (c), (d)
and (e) production before development dependencies, then by name; the baseline task is task 1 and the safety-net task, when present, is task 2.
**Validates: 3.1, 3.2, 3.4, 3.5, 3.6, 3.13**

Property 6: Task presence matches findings. *For any* autopsy, there is exactly one baseline task and `n + 1` tasks for
`n` findings; there is a safety-net task iff a `no-tests` finding
exists, a runtime task iff `runtime-eol`, a CI task iff `dead-ci`, a lockfile task iff `no-lockfile`, and exactly
one task per dependency finding. **Validates: 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.13**

Property 7: Replacement guidance. *For any* `missing-dependency` or `deprecated-dependency` finding, the task states
the table replacement when the package is in the table, and otherwise quotes the deprecation message from the
finding's evidence (or the missing-from-registry statement). **Validates: 4.2, 4.3, 4.4**

Property 8: Hook files are valid. *For any* autopsy and package manager, the kit has exactly two files under
`.kiro/hooks/`, both named `*.json` (none ending in `.kiro.hook`), each parsing as JSON and validating against the hook
schema (`version: 'v1'`, triggers `PostFileSave` and `PostTaskExec`); there is no `.kiro/agents/` file; no file
contains an unreplaced placeholder; and the `PostFileSave` matcher matches `package.json` and source paths but no
lockfile, `node_modules` or `.git` path. **Validates: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6**

Property 9: Fixed files. *For any* autopsy, the kit contains exactly the six files of Requirement 2.1, and the steering
file is identical for any two autopsies with the same repository name and package manager. **Validates: 2.1, 5.1, 5.4**

Property 16: The baseline task is always first. *For any* autopsy, including one with no findings, task 1 of the
generated `tasks.md` is titled "Get the patient breathing: establish a green baseline", is the only task without a
`_Findings:` line, cites requirement 1, and states that tests must not be deleted, skipped or weakened. The generated
policy states that the one-major and tests-pass rules do not apply until that task is done. **Validates: 3.13, 5.2**

Property 10: Availability gate. *For any* autopsy, `kitAvailability` is `ready` iff `unknownSections` is empty, and
otherwise lists exactly those sections with their plain names. **Validates: 9.1, 9.2, 9.5**

Property 11: Badge text matches the autopsy. *For any* score in 0-100 and its verdict, the rendered SVG contains the
text `revivability <score> · <verdict>` in its `<title>`, `aria-label` and visible text, and the score and verdict equal
those of the autopsy it came from. **Validates: 10.2, 10.6**

Property 12: Badge is well-formed and safe. *For any* string placed in a dynamic position, the SVG is well-formed XML and
contains no unescaped `<`, `>`, `&` or quote from the input; the colour is the one of the verdict. **Validates: 10.3, 10.6**

Property 13: Zip round trip. *For any* kit, unzipping `buildKitZip(kit)` with `fflate` returns the same paths and the same
text. **Validates: 7.1, 7.3**

Property 14: Snippet round trip. *For any* owner and repository, the Markdown snippet from `badgeMarkdown` contains
the badge URL and certificate URL, and decoding their query and path yields the original owner and repository.
**Validates: 11.1, 11.5**

## Testing strategy
Property 15 (the autopsy's package manager: its commands appear in every hook, the policy and every task; detection itself is
autopsy-core Property 12) **Validates: 12.1, 12.2, 12.3** is added to the kit properties. Properties 1-12, 14 and 15 are fast-check tests in `src/core/kit/*.property.test.ts` and `src/core/badge.property.test.ts`
(200 runs each), using a new `kitInputArb` in `src/core/test-arbitraries.ts` that builds an `Autopsy` by running
`diagnose` on the existing evidence arbitrary (so the findings are realistic) plus `hostileAutopsyArb` (adversarial names) for
Property 2. Property 13 runs in the web test project with 50 runs. Example tests: a recorded snapshot from
`fixtures/evidence/` rendered to a full kit and compared with a committed expected kit in `fixtures/kits/`
(`npm run fixtures:check` is extended to compare it); the hook JSON files; the badge for each verdict; the
availability messages. Handler tests for `api/badge.ts` use the injected fake `fetch`. Component tests cover the
confirmation flow and the copy fallback. A manual check, noted in the tasks, opens a generated kit in Kiro IDE and
Kiro CLI V3 to confirm the hooks load. No test hits the network.
