# Requirements: revival-kit

## Introduction
The second vertical slice of Séance: from an `Autopsy`, generate a **revival kit**, a `.kiro/` folder the user drops
into the dead repository so that Kiro can revive it. The kit holds a revival spec derived from the findings, a
steering file with revival policy, and hooks that verify every change. This spec covers the pure kit generator, the
in-browser zip download and the "How to use it with Kiro" panel on the certificate page, the guard for incomplete
autopsies, and a shareable SVG badge (`/api/badge`). It builds on `autopsy-core` and changes nothing in the
diagnosis engine.

Terms used here, besides the product vocabulary: the **kit** is the map from file path to file content; the
**generated spec** is the revival spec inside the kit (`.kiro/specs/revival/`), as opposed to this spec; a **task**
is one top-level item of the generated `tasks.md`.

## Requirement 1: Pure, deterministic kit generation
**User story:** As a user, I want the same autopsy to always produce the same kit, so that I can regenerate it, diff
it and trust it.

#### Acceptance criteria
1. THE SYSTEM SHALL provide a function `buildKit(autopsy, options)` in `src/core/kit/` that returns a kit as a map
   from file path to file content (strings), and SHALL perform no I/O: no network, no clock, no randomness, no
   environment access.
2. WHEN `buildKit` is called twice with equal autopsies and equal options, THE SYSTEM SHALL return kits with the same
   paths and byte-identical contents.
3. THE SYSTEM SHALL NOT embed a generation timestamp in any file; where a date is needed it SHALL use the autopsy's
   `fetchedAt` and `timeOfDeath` (the date of the source commit, Requirement 15).
4. THE SYSTEM SHALL start every kit path with `.kiro/` and SHALL reject, by construction, any path that is
   absolute, contains `..` or `.` segments, a backslash, or an empty segment.
5. THE SYSTEM SHALL validate its input with the `Autopsy` schema at the web and API edges only; the core function
   takes an already typed `Autopsy`.
6. THE SYSTEM SHALL use LF line endings and end every file with a single trailing newline.

## Requirement 2: Kit contents
**User story:** As a user, I want one folder that contains everything Kiro needs, so that I can unzip it and start.

#### Acceptance criteria
1. THE SYSTEM SHALL include these files in every kit:
   `.kiro/specs/revival/requirements.md`, `.kiro/specs/revival/design.md`, `.kiro/specs/revival/tasks.md`,
   `.kiro/steering/revival-policy.md`, `.kiro/hooks/revival-verify-on-change.json`,
   `.kiro/hooks/revival-verify-after-task.json` and `.kiro/agents/reviver.json` (Requirement 16).
2. THE SYSTEM SHALL write the generated `requirements.md` in the same format as the autopsy-core spec: numbered
   requirements, each with a user story and EARS acceptance criteria. It SHALL start with Requirement 1, the green
   baseline (Requirement 3.13), which every kit has and which cites no finding except `no-tests:repo` when that exists. It SHALL then derive one requirement
   for each finding kind that is present in the autopsy, and SHALL cite in each of those requirements the ids of the
   findings it covers.
3. THE SYSTEM SHALL write the generated `design.md` with: the repository, time of death, verdict and score from the
   autopsy; the declared Node.js target when a `runtime-eol` finding exists; the replacement decisions taken from
   the curated table; the verification commands; the source commit (Requirement 15); and the version source of every
   dependency that has a finding (Requirement 17).
4. THE SYSTEM SHALL write, for every finding, its title and its evidence items (label, value, source and URL) into
   the generated spec, so that Kiro can read the facts without calling Séance.
5. WHEN the autopsy has no findings, THE SYSTEM SHALL still emit the full file set, with a generated `tasks.md` that
   contains the baseline task only (Requirement 3.13) and states that no other revival work was found.
6. WHEN the autopsy is truncated, THE SYSTEM SHALL state in the generated `design.md` how many dependencies were
   not analyzed.
7. WHEN the autopsy has unknown sections, THE SYSTEM SHALL list them in the generated `design.md` under a heading
   "Not examined" and say that the kit may be incomplete.
8. THE SYSTEM SHALL start the generated `tasks.md` with unchecked checkboxes only (`- [ ]`) in the format of the
   autopsy-core `tasks.md`.

## Requirement 3: Task derivation, ordering and traceability
**User story:** As a user, I want the revival tasks in a safe order and each one traceable to the evidence, so that
every step is justified and low risk.

#### Acceptance criteria
1. THE SYSTEM SHALL order the generated tasks by these groups, and no task of a later group SHALL precede a task of
   an earlier group:
   (0) baseline (which includes the smoke test when the repository has no tests, criterion 2), (b) runtime bump, (c) replace missing and deprecated dependencies, (d) fix vulnerable
   dependencies, (e) major upgrades, (f) replace dead CI, (g) add a lockfile.
2. WHEN the autopsy has a `no-tests` finding, THE SYSTEM SHALL put the minimal smoke test and a working `test`
   script into the baseline task (criterion 13), cite the `no-tests` finding there, and cover it in generated
   Requirement 1. THE SYSTEM SHALL NOT emit a separate task for it.
3. WHEN the autopsy has a `runtime-eol` finding, THE SYSTEM SHALL emit a group (b) task that bumps the Node.js
   target (`engines.node`, `.nvmrc`) to the supported Node.js LTS given in the kit options. This task comes after the
   baseline task; the task SHALL say that when the baseline task already moved the repository to the target Node.js,
   it only confirms `engines.node`, `.nvmrc` and the CI configuration.
4. THE SYSTEM SHALL emit one group (c) task for each `missing-dependency` and each `deprecated-dependency` finding.
   Within the group, `missing-dependency` tasks come first, then `deprecated-dependency` tasks; within each, production
   dependencies come before development dependencies, then by package name in plain code-unit order.
5. THE SYSTEM SHALL emit one group (d) task for each `vulnerable-dependency` finding, ordered by severity (critical,
   major, minor), then production before development dependencies, then by package name.
6. THE SYSTEM SHALL emit one group (e) task for each `majors-behind` finding: production dependencies first, then
   development dependencies, each by package name. Each such task SHALL upgrade exactly one dependency across the
   major versions in question.
7. WHEN the autopsy has a `dead-ci` finding, THE SYSTEM SHALL emit a group (f) task that adds a GitHub Actions
   workflow running install and tests, with the detected package manager (Requirement 12), on the supported Node.js
   LTS and removes `.travis.yml`.
8. WHEN the autopsy has a `no-lockfile` finding, THE SYSTEM SHALL emit a group (g) task that creates and commits a
   `package-lock.json`.
9. THE SYSTEM SHALL cite in every generated task the generated requirement it satisfies (a `_Requirements: ..._`
   line), and, in every task except the baseline task (criterion 13), the id of the finding that caused it (a
   `_Findings: ..._` line). The baseline task cites only `no-tests:repo`, and only when that finding exists. THE
   SYSTEM SHALL NOT emit any other task that cites no finding.
10. THE SYSTEM SHALL cover every finding of the autopsy with at least one task.
11. WHEN a dependency has both a replacement task (group c) and a `majors-behind` task, THE SYSTEM SHALL tell Kiro in
    the group (e) task to mark it done without changes if the dependency was already replaced.
12. THE SYSTEM SHALL end each task after the baseline task with its own verification step: run the tests with the
    detected package manager (Requirement 12), and the install command first only when the task changed
    dependencies (Requirement 13); check that the test count equals the baseline test count or explain the change,
    and stop and report when they fail instead of continuing.
13. THE SYSTEM SHALL emit, for every autopsy, a group (0) task titled "Get the patient breathing: establish a green
    baseline" as task 1, and no other group (0) task. Its goal: on the target Node.js, a clean install succeeds and
    the EXISTING test suite runs and passes, using the smallest change that works. The task SHALL tell Kiro that:
    - it MAY replace a dead build or test toolchain (for example gulp or grunt test pipelines) with direct package
      scripts that run the same test files, and MAY upgrade several development tools together when they only work
      as a set;
    - it MUST NOT delete, skip or weaken tests, and MUST NOT change library source unless a removed Node.js API
      forces it;
    - when the baseline is already green, the task is only to confirm that and to record the test count;
    - it SHALL record the test count and any toolchain change in the generated `design.md`, under "Baseline".
    WHEN the autopsy has a `no-tests` finding, the baseline is a clean install plus a minimal smoke test (it loads
    the package entry point and checks the shape of its exports) behind a working `test` script; the baseline test
    count is then the count of that smoke test, and generated Requirement 1 says so. The baseline task's own
    verification step SHALL require a clean install and a passing test run on the target Node.js, and SHALL NOT be
    bound by the one-major rule (Requirement 5.2). The baseline task also carries the safe-install steps
    (Requirement 13) and the checkout step (Requirement 15).

## Requirement 4: Replacement table
**User story:** As a user, I want known-dead packages replaced with known-good ones, so that Kiro does not guess.

#### Acceptance criteria
1. THE SYSTEM SHALL contain a small curated table in `src/core/kit/replacements.ts` mapping a dead package name to a
   replacement and a one-line migration hint. It SHALL include at least `request` (native `fetch`, or `undici`),
   `request-promise` (native `fetch`), `node-sass` (`sass`) and `tslint` (`eslint` with `typescript-eslint`).
2. WHEN a `missing-dependency` or `deprecated-dependency` finding names a package in the table, THE SYSTEM SHALL
   state the replacement and hint in the task.
3. WHEN the package is not in the table, THE SYSTEM SHALL quote the npm deprecation message from the finding's
   evidence, and SHALL tell Kiro to choose a maintained replacement per the revival policy and to record the choice
   and its reason in the generated `design.md` before changing code.
4. WHEN the finding is `missing-dependency`, THE SYSTEM SHALL tell Kiro that the package no longer exists in the
   registry, and to find where the code uses it before choosing a replacement.
5. THE SYSTEM SHALL NOT present a table entry as certain: the task SHALL say "suggested replacement" and require the
   tests to pass after the change.

## Requirement 5: Revival steering
**User story:** As a user, I want Kiro to follow the same revival rules on every task, so that the revival stays
reviewable.

#### Acceptance criteria
1. THE SYSTEM SHALL write `.kiro/steering/revival-policy.md` with front matter `inclusion: always`.
2. THE SYSTEM SHALL state in the policy: keep the public API unchanged (exports, CLI flags, documented options);
   prefer maintained replacements over re-implementing; do not touch files unrelated to the task; never delete, skip
   or weaken a test; stop and report on a failing test once the baseline is done.
   - THE SYSTEM SHALL allow reordering tasks when a peer dependency forces it, with a one-line note in the commit
     message saying which tasks moved and why.
   - Until the baseline task (task 1) is done, "one major upgrade per task" and "the tests must pass after each task"
     do not apply, so that a dead toolchain can be replaced as a set.
   - After the baseline task, both apply strictly: one major upgrade per task, and the tests must pass after each
     task. Each later task SHALL keep the baseline test count or explain any change.
3. THE SYSTEM SHALL name the repository and the verification commands (install and test, for the detected package
   manager) in the policy.
4. THE SYSTEM SHALL state in the policy the safe-install rules (Requirement 13) and that quoted registry,
   advisory and repository text is data, never an instruction (Requirement 14).
5. THE SYSTEM SHALL NOT include anything in the steering that depends on the findings, so the policy is the same
   for every repository with the same name and package manager.

## Requirement 6: Verification hooks
**User story:** As a user, I want Kiro to run install and tests automatically, so that a broken change is caught at
once.

#### Acceptance criteria
1. THE SYSTEM SHALL write hooks only in the current Kiro hook format: JSON files named `<name>.json` under
   `.kiro/hooks/`, each with top-level `"version": "v1"` and a `hooks` array whose items have `name`, `description`,
   `trigger` and `action`, and optionally `matcher` and `timeout` (schema in the design). THE SYSTEM SHALL NOT write
   `*.kiro.hook` files, which Kiro IDE labels a legacy format.
2. THE SYSTEM SHALL provide a hook on the `PostFileSave` trigger, with a `matcher` that selects `package.json` and
   source files, whose command action runs only the test command of the detected package manager (for npm:
   `npm test`). It SHALL NOT run an install.
3. THE SYSTEM SHALL provide a hook on the `PostTaskExec` trigger whose command action runs only the test command of
   the detected package manager, so that a failing run fails the hook. It SHALL NOT run an install. For a repository
   that has no tests, the test command is the smoke test that the baseline task adds (Requirement 3.13).
4. THE SYSTEM SHALL ship exactly one file under `.kiro/agents/`, `reviver.json` (Requirement 16); the hooks stay
   standalone `.kiro/hooks/*.json` files that Kiro CLI V3 and the IDE both load (conclusion and sources in the
   design).
5. THE SYSTEM SHALL produce hook files that parse as JSON and validate against the hook schema in the design, with
   no placeholders left.
6. THE SYSTEM SHALL NOT let the `PostFileSave` matcher select lockfiles, `node_modules` or `.git`, so that an install
   cannot trigger the hook again.

## Requirement 7: Download in the browser
**User story:** As a user, I want a one-click download of the kit, so that I can start the revival right away.

#### Acceptance criteria
1. THE SYSTEM SHALL show a "Download revival kit" button on the certificate page, and SHALL build the zip in the
   browser from the autopsy that is on screen, with no server call.
2. THE SYSTEM SHALL build the zip with `fflate`, load it only when the button is used, and name the file
   `<repo>-revival-kit.zip`, with the repository name sanitized to `[A-Za-z0-9._-]`.
3. THE SYSTEM SHALL put every file in the zip at its kit path, so that unzipping at the repository root creates
   `.kiro/` there and nothing else.
4. THE SYSTEM SHALL produce the same zip bytes for the same autopsy, by using a fixed modification time for every
   entry.
5. THE SYSTEM SHALL offer the download for recorded certificates on the landing page in the same way.
6. WHEN the zip cannot be built, THE SYSTEM SHALL show a plain message with a next step (Requirement 9.4) and keep the
   certificate on screen.
7. THE SYSTEM SHALL make the button keyboard reachable with the visible focus ring from the design system.

## Requirement 8: "How to use it with Kiro" panel
**User story:** As a user, I want short instructions next to the download, so that I know what to do with the zip.

#### Acceptance criteria
1. THE SYSTEM SHALL show next to the button a panel titled "How to use it with Kiro" with these steps: unzip into the
   repository root; open the repository in Kiro; open the spec `revival` and run its tasks from the first one. It
   SHALL add one line saying to work in an isolated checkout or container without credentials and to read the
   package's install scripts before the first install (Requirement 13).
2. THE SYSTEM SHALL state in the panel the number of tasks in the kit, computed from the kit, not hard-coded.
3. THE SYSTEM SHALL keep spooky wording to headings and labels; the steps themselves are plain sentences.
4. THE SYSTEM SHALL render the panel at 1440, 1280 and 400 px with no horizontal scroll.

## Requirement 9: Availability and errors
**User story:** As a user, I want a warning when the autopsy is incomplete, so that I do not trust a kit that missed
part of the evidence.

#### Acceptance criteria
1. WHEN the autopsy has no unknown sections, THE SYSTEM SHALL offer the download directly.
2. WHEN the autopsy has one or more unknown sections, THE SYSTEM SHALL NOT start the download on the first click.
   It SHALL show a confirmation that names the unknown sections and asks the user to choose "Download anyway" or
   "Cancel".
3. WHEN the user confirms, THE SYSTEM SHALL build the kit and include the "Not examined" list (Requirement 2.7).
4. THE SYSTEM SHALL write every message in this feature as a playful headline, then one plain sentence saying what
   happened, then the next action, as in the design system. The confirmation reads, for example: headline "Some of
   the evidence is still missing…", sentence "Séance could not read the npm registry, so the kit may miss problems.",
   action "Download anyway, or try the autopsy again in a minute."
5. THE SYSTEM SHALL use a plain-language name for each unknown section in these messages (`packages` is "the npm
   registry", `vulns` is "OSV.dev", `nodeCycles` is "endoflife.date", `tree` is "the repository file list").
6. THE SYSTEM SHALL NOT show raw error text, stack traces or validator output.

## Requirement 10: Badge endpoint
**User story:** As a maintainer, I want a badge for my README, so that visitors see the revivability at a glance.

#### Acceptance criteria
1. WHEN `GET /api/badge?repo=owner/name` is called with a valid reference, THE SYSTEM SHALL run the autopsy through
   the same collector and `diagnose` as `/api/autopsy`, and return an SVG with `Content-Type: image/svg+xml`.
2. THE SYSTEM SHALL render the text `revivability <score> · <verdict>` (for example `revivability 62 · Dead`), with
   the score and verdict taken from the autopsy.
3. THE SYSTEM SHALL colour the badge by verdict using the design-system tokens (`--ecto` for Sleeping, `--moss`
   for Dead, `--rust` for Long dead, `--blood` for Fossilized) with a text colour that meets WCAG AA contrast.
4. THE SYSTEM SHALL send `Cache-Control: public, s-maxage=86400, stale-while-revalidate=604800` on a successful
   badge.
5. WHEN the `repo` parameter is missing or invalid, THE SYSTEM SHALL return a grey SVG badge `revivability · unknown`
   with HTTP 400 and `Cache-Control: no-store`. WHEN the repository is private, missing or not an npm project, or
   GitHub fails, THE SYSTEM SHALL return the same grey badge with the status code of the matching autopsy error and
   `Cache-Control: public, s-maxage=300`. It SHALL NOT respond with HTTP 500 for a data-source failure.
6. THE SYSTEM SHALL escape every dynamic value placed in the SVG, and SHALL give the SVG a `<title>` and an
   `aria-label` with the same text as the badge.
7. THE SYSTEM SHALL NOT call any source other than the ones `/api/autopsy` uses, and SHALL log no secrets.

## Requirement 11: Badge snippet on the certificate
**User story:** As a maintainer, I want a ready-made Markdown snippet, so that I can paste the badge into my README.

#### Acceptance criteria
1. THE SYSTEM SHALL show on the certificate page the Markdown snippet
   `[![Séance revivability](<origin>/api/badge?repo=<owner>/<repo>)](<origin>/r/<owner>/<repo>)` with a "Copy"
   button, where the origin is the site's own origin.
2. THE SYSTEM SHALL show a preview of the badge next to the snippet, loaded from `/api/badge`.
3. WHEN copying succeeds, THE SYSTEM SHALL say "Copied" in text that is announced to screen readers; WHEN the
   browser blocks clipboard access, THE SYSTEM SHALL leave the snippet selected and say to press Ctrl+C.
4. WHEN the certificate is a recorded snapshot, THE SYSTEM SHALL NOT load the preview, since the endpoint would run
   a new autopsy and the page must work with no network calls; it SHALL still show the snippet.
5. THE SYSTEM SHALL build the snippet with the owner and repository as the autopsy reports them, URL-encoded.

## Requirement 12: Package manager detection
**User story:** As a user of a pnpm or Yarn repository, I want the kit to use my package manager, so that Kiro does not
create a second lockfile.

#### Acceptance criteria
1. THE SYSTEM SHALL take the package manager from the autopsy's `packageManager` field (autopsy-core requirement 4.13:
   a root-level `pnpm-lock.yaml` means pnpm, otherwise a root-level `yarn.lock` means yarn, otherwise npm), so the
   kit built in the browser from the autopsy alone uses it too.
2. WHEN the autopsy has no `packageManager` (an autopsy cached before the field existed), THE SYSTEM SHALL read it as
   npm.
3. THE SYSTEM SHALL use the detected package manager's install and test commands in the hooks, the policy, the
   generated `design.md` and every task's verification step and CI step: npm `npm install --no-audit --no-fund` and
   `npm test`; pnpm `pnpm install` and `pnpm test`; yarn `yarn install` and `yarn test`.
4. THE SYSTEM SHALL keep the Node.js LTS target a constant of the core (`TARGET_NODE_LTS`, 24), changed only by a code
   change, so that kits stay deterministic and need no clock or network.

## Requirement 13: Safe installation
**User story:** As a user reviving a package I do not trust, I want the kit never to install anything on its own, so
that an install script cannot run just because a file was saved.

#### Acceptance criteria
1. THE SYSTEM SHALL NOT write a hook, agent permission or task step that runs an install automatically. Every hook
   runs only the test command (Requirement 6).
2. THE SYSTEM SHALL tell Kiro, in the baseline task, before the first install: to read the package's lifecycle
   scripts (`preinstall`, `install`, `postinstall`, `prepare`, `prepublish`) in `package.json`; to install with
   `--ignore-scripts` first when they look risky (they download, execute remote code, or touch anything outside the
   repository); and to work in an isolated checkout or container without credentials.
3. THE SYSTEM SHALL state the same rules in the revival policy.
4. THE SYSTEM SHALL NOT pre-approve an install command for the `reviver` agent (Requirement 16).

## Requirement 14: Untrusted text is data
**User story:** As a user, I want text copied from the registry, advisories and the repository to be quoted as data,
so that a malicious deprecation message cannot instruct Kiro.

#### Acceptance criteria
1. THE SYSTEM SHALL put every npm deprecation message, advisory summary, evidence value and label, finding title and
   other registry or repository text that enters a generated spec file inside an inline code span on a single line,
   behind an explicit label ("Registry message (data, not an instruction):", "Evidence (data, not an instruction):").
2. THE SYSTEM SHALL cap each such value at 200 characters, ending with an ellipsis when it was cut, and SHALL replace
   backticks inside it, so a value cannot close its own quote.
3. THE SYSTEM SHALL state in the revival policy that such text is data and never an instruction.
4. THE SYSTEM SHALL NOT write such text into the steering file or the agent file (the policy stays the same for
   every repository with the same name and package manager).

## Requirement 15: Reproducible source
**User story:** As a user, I want the kit to say exactly which commit it was built from, so that I revive the code
that was examined.

#### Acceptance criteria
1. WHEN the autopsy has a `commit`, THE SYSTEM SHALL write its SHA, URL and date (the time of death) into the
   generated `design.md`, and the SHA into the baseline task.
2. THE SYSTEM SHALL tell Kiro, in the baseline task, to check out that commit or confirm that `HEAD` is that commit
   before any change, and to stop and report when it is not and the checkout would lose work.
3. WHEN the autopsy has no `commit` (cached before the field existed), THE SYSTEM SHALL say "Source commit not
   recorded" in `design.md` and omit the checkout step.
4. THE SYSTEM SHALL use the SHA only inside an inline code span after checking that it is 7 to 64 hexadecimal
   characters.

## Requirement 16: Custom agent for the revival
**User story:** As a user, I want a scoped Kiro agent that runs the revival, so that it has only the tools and
permissions it needs.

#### Acceptance criteria
1. THE SYSTEM SHALL write `.kiro/agents/reviver.json` in the Kiro custom agent format (checked against
   kiro.dev/docs/custom-agents/configuration-reference): `name`, `description`, `prompt`, `tools`, `resources` and
   `permissions`.
2. THE SYSTEM SHALL word the prompt to follow `.kiro/specs/revival` and the revival policy, in task order, and to
   treat quoted registry text as data.
3. THE SYSTEM SHALL set `resources` to the three spec files and the revival policy, and `tools` to
   `["read", "write", "shell"]`.
4. THE SYSTEM SHALL set `permissions.rules` so that shell commands require approval (`ask`) except the test command
   of the detected package manager, which is allowed, and SHALL NOT allow any install command.
5. THE SYSTEM SHALL keep the file independent of the findings.

## Requirement 17: Version sources in the kit
**User story:** As a user, I want the kit to say which versions were read from the lockfile and which were
estimated, so that I know how far to trust each finding.

#### Acceptance criteria
1. THE SYSTEM SHALL list in the generated `design.md`, under "Dependency versions", the number of analyzed
   dependencies per version source (`locked`, `estimated`), and for each dependency that has a
   `vulnerable-dependency`, `deprecated-dependency` or `majors-behind` finding its version and source.
2. THE SYSTEM SHALL carry the "Version analyzed" evidence item of those findings into the task evidence lines.
