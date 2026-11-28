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
    render-hooks.ts          *.kiro.hook files and agents/revival.json
    paths.ts                 isSafeKitPath
src/web/kit/                 zip.ts (fflate), KitPanel.tsx (button, how-to panel, confirmation), BadgeSnippet.tsx
```
`structure.md` is updated in the same change that adds these folders.

## Data model
```ts
type Kit = Readonly<Record<string, string>>;            // kit path -> UTF-8 text; keys are inserted in sorted order

type KitOptions = {
  targetNode: number;                                   // supported Node.js LTS major for the bump and CI; default TARGET_NODE_LTS (24)
  replacements?: Record<string, Replacement>;           // defaults to the curated table
};
type Replacement = { to: string; hint: string };        // e.g. { to: 'sass', hint: 'Same API for most projects; replace require("node-sass") with require("sass").' }

type TaskGroup = 'safety-net' | 'runtime' | 'replace' | 'vulnerable' | 'major' | 'ci' | 'lockfile';
type RevivalTask = { n: number; group: TaskGroup; title: string; body: string[];
  findingIds: string[]; requirement: number };          // requirement = number in the generated requirements.md

type Availability =
  | { status: 'ready' }
  | { status: 'needs-confirmation'; unknown: UnknownSection[] };
```
`TARGET_NODE_LTS` is a constant in the core, not read from the clock or the network (the core is pure). The API
and UI pass nothing, so the kit always uses the constant. Bumping it is a code change that regenerates every kit.

## Core modules
- **plan.ts**: `planTasks(autopsy, options): RevivalTask[]`. Turns findings into tasks and sorts them with one
  composite key, so the ordering rule lives in one place:
  `key = [groupRank, kindRank, severityRank, depKindRank, packageName]` with
  `groupRank`: safety-net 0, runtime 1, replace 2, vulnerable 3, major 4, ci 5, lockfile 6;
  `kindRank` (inside replace only): `missing-dependency` 0, `deprecated-dependency` 1;
  `severityRank` (inside vulnerable only): critical 0, major 1, minor 2, elsewhere 0;
  `depKindRank`: `prod` 0, `dev` 1, taken from `autopsy.dependencies` by name (a finding without a matching
  dependency counts as `prod`); non-dependency findings use `''` as package name.
  Names compare by plain code-unit order. Tasks are numbered 1..n after sorting. Each finding yields exactly one
  task, citing its id. Requirement numbers are assigned per present kind in group order (see below).
- **replacements.ts**: `REPLACEMENTS`, a frozen table with a hint per entry:
  | Package | Replacement | Hint |
  |---|---|---|
  | `request` | native `fetch` (or `undici` for streams and agents) | Replace `request(opts, cb)` with `await fetch(url, init)`; check redirects, timeouts and streaming. |
  | `request-promise` | native `fetch` | Same as `request`; drop the promise wrapper. |
  | `node-sass` | `sass` | Same API for most uses; change the import and drop native build steps. |
  | `tslint` | `eslint` with `typescript-eslint` | Migrate rules with `tslint-to-eslint-config`. |
  The table is small on purpose (Requirement 4.1). Lookup uses the package name of the finding (`finding.package`).
- **render-spec.ts**: pure string builders.
  - `requirements.md`: introduction (repository, time of death, verdict, score), then one requirement per present
    finding kind, numbered in group order: `no-tests`, `runtime-eol`, `missing-dependency`,
    `deprecated-dependency`, `vulnerable-dependency`, `majors-behind`, `dead-ci`, `no-lockfile`. Each has a user
    story, EARS criteria (`WHEN ... THE SYSTEM SHALL ...`), and a line `_Findings:_` with the ids.
    Example: `WHEN npm run test is executed, THE SYSTEM SHALL exit with code 0 and run at least one test.`
  - `design.md`: summary, Node target, replacement decisions (table entries or "to be decided by Kiro; record the
    choice here"), "Not examined" list, truncation note, verification commands.
  - `tasks.md`: `- [ ] N. Title` with indented body bullets, then
    `_Requirements:_ R` and `_Findings:_ id, id`. Every task ends with the verification bullet
    "Run `npm install` and `npm test`. If anything fails, stop and report; do not start the next task."
- **render-steering.ts**: the fixed policy text; the only input is the repository name.
- **render-hooks.ts**: builds the hook objects and serializes them with `JSON.stringify(obj, null, 2) + '\n'`.
- **availability.ts**: `kitAvailability(autopsy): Availability`; `describeUnknown(sections): string[]` using the plain
  names from Requirement 9.5. Returns `needs-confirmation` when `unknownSections.length > 0`.
- **paths.ts**: `isSafeKitPath(path)`: starts with `.kiro/`, no empty, `.` or `..` segment, no `\`, no NUL. `buildKit`
  asserts it for every key through a single `addFile` helper that returns a `Result` and drops nothing silently; a
  unit test and Property 2 cover that no builder produces an unsafe path. Repository names never become path
  segments, so user data cannot cause an escape.
- **build-kit.ts**: calls the renderers, inserts files in sorted path order and returns the frozen `Kit`.
- **badge.ts**: `renderBadge(score, verdict): string`, `unknownBadge(): string`, `badgeText(score, verdict)`
  (`revivability 62 · Dead`), `badgeMarkdown(origin, owner, repo)`, and `escapeXml`.

## Generated task text by group
| Group | Finding | Task (summary) |
|---|---|---|
| safety-net | `no-tests:repo` | Add a minimal smoke test (loads the package entry point, checks the export shape) and a `test` script; confirm it passes on the untouched code. |
| runtime | `runtime-eol:repo` | Set `engines.node` and `.nvmrc` to the target LTS; fix breakage caused by removed Node APIs only. |
| replace | `missing-dependency:<pkg>` | Package no longer in the registry. Find its uses, then replace with the suggested replacement or a maintained alternative. |
| replace | `deprecated-dependency:<pkg>` | Quote the deprecation message; suggested replacement from the table, otherwise choose a maintained one and record it in `design.md`. |
| vulnerable | `vulnerable-dependency:<pkg>` | Upgrade to the smallest version that fixes the listed advisories (IDs and links quoted); no major jump unless required. |
| major | `majors-behind:<pkg>` | Upgrade this one dependency from the version at death to the latest, reading its changelog; skip if already replaced. |
| ci | `dead-ci:repo` | Add `.github/workflows/ci.yml` (checkout, setup-node with the target LTS, `npm ci` or `npm install`, `npm test`); remove `.travis.yml`. |
| lockfile | `no-lockfile:repo` | Run `npm install`, commit `package-lock.json`. |
All tasks also carry an evidence line for each evidence item (label, value, source URL).

## Hook file format
Kiro IDE loads every file in `.kiro/hooks/` whose name ends in `.kiro.hook`. Each is one JSON object. Kiro CLI does
not read these files; it reads hooks from agent configuration, so the kit also ships a CLI agent
(`.kiro/agents/revival.json`).

IDE hook schema (the kit only uses the values listed; the IDE supports more events):
```ts
type KiroHook = {
  name: string;                       // shown in the Hooks panel
  description: string;
  version: '1';
  enabled: true;
  when:
    | { type: 'fileEdited'; patterns: string[] }          // glob patterns, relative to the workspace root
    | { type: 'postTaskExecution' };
  then:
    | { type: 'runCommand'; command: string }
    | { type: 'askAgent'; prompt: string };
};
```
Files:
```jsonc
// .kiro/hooks/revival-verify-on-change.kiro.hook
{ "name": "Revival: install and test on change",
  "description": "Runs install and the tests after source or package.json edits.",
  "version": "1", "enabled": true,
  "when": { "type": "fileEdited",
            "patterns": ["package.json", "src/**/*", "lib/**/*", "test/**/*", "tests/**/*", "index.js"] },
  "then": { "type": "runCommand", "command": "npm install --no-audit --no-fund && npm test" } }

// .kiro/hooks/revival-verify-after-task.kiro.hook
{ "name": "Revival: verify after each task",
  "description": "After a spec task finishes, run install and tests; stop on failure.",
  "version": "1", "enabled": true,
  "when": { "type": "postTaskExecution" },
  "then": { "type": "askAgent",
            "prompt": "Run `npm install --no-audit --no-fund` and `npm test`. If either fails, fix the cause inside the task you just finished or stop and report. Do not start the next task until both pass." } }
```
The change hook does not watch the lockfile or `node_modules` (Requirement 6.6), because `npm install` rewrites the
lockfile and would retrigger the hook. Patterns that match nothing in a given repository are harmless.

Kiro CLI agent (`.kiro/agents/revival.json`), using the CLI's agent-config hooks:
```jsonc
{ "name": "revival",
  "description": "Revives this repository by following the revival spec and policy.",
  "prompt": "Follow .kiro/steering/revival-policy.md and execute the tasks in .kiro/specs/revival/tasks.md in order.",
  "tools": ["*"],
  "resources": ["file://.kiro/steering/revival-policy.md", "file://.kiro/specs/revival/**/*.md"],
  "hooks": { "stop": [ { "command": "npm install --no-audit --no-fund && npm test" } ] } }
```
The format claims above come from Kiro's documented hook and agent formats as the author knows them; the first
task of the implementation re-checks them against the current docs and a real Kiro install before the schemas are
frozen (see Open questions in the summary).

## Zip and download (browser)
- `src/web/kit/zip.ts`: `buildKitZip(kit): Promise<Uint8Array>` dynamically imports `fflate`, converts each string with
  `strToU8`, and calls `zipSync(files, { level: 6, mtime: new Date(Date.UTC(1980, 0, 1)) })` so the bytes depend only
  on the kit. Entries are added in sorted path order.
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

Property 3: Every finding is covered. *For any* autopsy, each finding id appears in the `_Findings:_` line of at least
one task of the generated `tasks.md`, and in the generated `requirements.md`. **Validates: 2.2, 3.10**

Property 4: Every task cites an existing finding. *For any* autopsy, each task of the generated `tasks.md` cites at
least one finding id, every cited id belongs to `autopsy.findings`, and every cited requirement number exists in
the generated `requirements.md`. **Validates: 3.9**

Property 5: Task order respects the rule. *For any* autopsy, parsing the generated `tasks.md` gives groups in
non-decreasing order (a to g); inside group (c) missing before deprecated; inside (d) by severity; inside (c), (d)
and (e) production before development dependencies, then by name; the safety-net task, when present, is task 1.
**Validates: 3.1, 3.2, 3.4, 3.5, 3.6**

Property 6: Task presence matches findings. *For any* autopsy, there is a safety-net task iff a `no-tests` finding
exists, a runtime task iff `runtime-eol`, a CI task iff `dead-ci`, a lockfile task iff `no-lockfile`, and exactly
one task per dependency finding. **Validates: 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8**

Property 7: Replacement guidance. *For any* `missing-dependency` or `deprecated-dependency` finding, the task states
the table replacement when the package is in the table, and otherwise quotes the deprecation message from the
finding's evidence (or the missing-from-registry statement). **Validates: 4.2, 4.3, 4.4**

Property 8: Hook files are valid. *For any* autopsy, every `.kiro/hooks/*.kiro.hook` file parses as JSON and
validates against the hook schema, and `.kiro/agents/revival.json` parses and has `hooks.stop` with one command;
no file contains an unreplaced placeholder; the change hook's patterns include neither a lockfile nor `node_modules`.
**Validates: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6**

Property 9: Fixed files. *For any* autopsy, the kit contains exactly the seven files of Requirement 2.1, and the
steering file is identical for any two autopsies of the same repository name. **Validates: 2.1, 5.1, 5.4**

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
Properties 1-12 and 14 are fast-check tests in `src/core/kit/*.property.test.ts` and `src/core/badge.property.test.ts`
(200 runs each), using a new `autopsyArbitrary` in `src/core/test-arbitraries.ts` that builds an `Autopsy` by running
`diagnose` on the existing evidence arbitrary (so the findings are realistic) plus an adversarial-names variant for
Property 2. Property 13 runs in the web test project with 50 runs. Example tests: a recorded snapshot from
`fixtures/evidence/` rendered to a full kit and compared with a committed expected kit in `fixtures/kits/`
(`npm run fixtures:check` is extended to compare it); the hook JSON files; the badge for each verdict; the
availability messages. Handler tests for `api/badge.ts` use the injected fake `fetch`. Component tests cover the
confirmation flow and the copy fallback. A manual check, noted in the tasks, opens a generated kit in Kiro IDE and
Kiro CLI to confirm the hooks load. No test hits the network.
