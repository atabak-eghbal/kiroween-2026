# Implementation plan: revival-kit

- [x] 1. Verify formats and add the dependency
  - [x] 1.1 Hook format: current v1 JSON in `.kiro/hooks/<name>.json`, triggers `PostFileSave` and `PostTaskExec`,
    no `.kiro/agents/` file (decision and sources are in `design.md`).
    - _Requirements: 6.1, 6.4_
  - [x] 1.2 Add `fflate` with `npm install fflate`.
    - _Requirements: 7.2_
  - [x] 1.3 Update `structure.md` with the new folders (`src/core/kit/`, `src/core/badge.ts`, `api/badge.ts`,
    `src/web/kit/`, `fixtures/kits/`). Done with task 8 to 10, when `api/badge.ts` and `src/web/kit/` were added.
    - _Requirements: 1.1_

- [x] 2. Kit scaffolding and paths
  - [x] 2.1 `src/core/kit/paths.ts` (`isSafeKitPath`) and the `Kit`, `KitOptions`, `RevivalTask` types.
    - _Requirements: 1.1, 1.4_
  - [x] 2.2 `kitInputArb` (realistic, through `diagnose`, with tree paths and a random replacement table) and `hostileAutopsyArb` (adversarial names) in
    `src/core/test-arbitraries.ts`.
    - _Requirements: 1.2_
  - [x] 2.3 `src/core/kit/package-manager.ts` (install/test commands; detection moved to `src/core/package-manager.ts` and
    `autopsy.packageManager`) and
    `src/core/kit/options.ts` (`TARGET_NODE_LTS`, `resolveOptions`); example tests and Property 15.
    - _Requirements: 12.1, 12.2, 12.3, 12.4_

- [x] 3. Task planning
  - [x] 3.1 `src/core/kit/replacements.ts` with the four curated entries.
    - _Requirements: 4.1, 4.5_
  - [x] 3.2 `src/core/kit/plan.ts`: one task per finding, composite sort key, numbering, requirement numbers.
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.10, 3.11_
  - [x] 3.3 Property tests for Properties 4, 5 and 6; example tests per group, including a repository that has every
    finding kind and one with no findings.
    - _Requirements: 3.1-3.10, 2.5_

- [x] 4. Renderers
  - [x] 4.1 `render-spec.ts`: `requirements.md`, `design.md`, `tasks.md` (evidence lines, "Not examined", truncation
    note, verification step in every task, replacement guidance).
    - _Requirements: 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 3.12, 4.2, 4.3, 4.4_
  - [x] 4.2 `render-steering.ts` with the revival policy.
    - _Requirements: 5.1, 5.2, 5.3, 5.4_
  - [x] 4.3 `render-hooks.ts`: two hooks in the v1 JSON format (`PostFileSave`, `PostTaskExec`) for the detected
    package manager; `hook-schema.ts` (zod) for the hook files used in tests.
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_
  - [x] 4.4 Property tests for Properties 3, 7 and 8; example test for each hook file's exact JSON.
    - _Requirements: 2.2, 3.9, 3.10, 4.2-4.4, 6.1-6.6_

- [x] 5. `buildKit`
  - [x] 5.1 `src/core/kit/build-kit.ts`: assemble, sort paths, LF endings and trailing newline, frozen result.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.6, 2.1_
  - [x] 5.2 Property tests for Properties 1, 2 and 9.
    - _Requirements: 1.2, 1.3, 1.4, 1.6, 2.1, 5.1, 5.4_
  - [x] 5.3 Availability: `kitAvailability` and `describeUnknown`; property test for Property 10.
    - _Requirements: 9.1, 9.2, 9.5_

- [x] 6. Badge core
  - [x] 6.1 `src/core/badge.ts`: `renderBadge`, `unknownBadge`, `badgeText`, `badgeMarkdown`, `escapeXml`; colour contrast
    test for the four verdict colours.
    - _Requirements: 10.2, 10.3, 10.6, 11.1, 11.5_
  - [x] 6.2 Property tests for Properties 11, 12 and 14.
    - _Requirements: 10.2, 10.3, 10.6, 11.1, 11.5_

- [x] 7. Checkpoint: all core tests green, `npm run typecheck` and `npm run lint` clean. Generate the kit for each
  recorded snapshot and store it in `fixtures/kits/`; extend `fixtures:check` to compare. Ask the user to read one
  generated `tasks.md` and the hook files, and to confirm the task order and wording before continuing.
  Review note: done. The user approved the generated plan unchanged and asked for two autopsy-core changes (Node
  targets below 4 are end of life; `Autopsy.packageManager`), both made before task 8.
  - _Requirements: 1.2, 2.1-2.8, 3.1-3.12_

- [x] 8. Badge API
  - [x] 8.1 `api/badge.ts`: validate, collect, diagnose, render; headers and the grey badge for every error row. `.js`
    import specifiers.
    - _Requirements: 10.1, 10.4, 10.5, 10.7_
  - [x] 8.2 Handler tests with an injected fake `fetch` for success, invalid `repo`, private repository, no
    `package.json`, GitHub failure and partial autopsy; assert headers and status codes.
    - _Requirements: 10.1-10.7_

- [x] 9. Zip and download
  - [x] 9.1 `src/web/kit/zip.ts` with dynamic `fflate` import, fixed mtime and sorted entries; `downloadKit`.
    - _Requirements: 7.1, 7.2, 7.3, 7.4_
  - [x] 9.2 Property test for Property 13 and a determinism check of the zip bytes (Property 1).
    - _Requirements: 7.3, 7.4_

- [x] 10. Certificate UI
  - [x] 10.1 `KitPanel`: "Download revival kit" button, "How to use it with Kiro" panel with the task count, tokens from
    `design-system.md`, keyboard focus ring.
    - _Requirements: 7.1, 7.7, 8.1, 8.2, 8.3_
  - [x] 10.2 Unknown-section confirmation and the zip-failure message in the "headline, sentence, next action" style; optional
    spirit-guide ghost pointing at the button, still under reduced motion.
    - _Requirements: 7.6, 9.1, 9.2, 9.3, 9.4, 9.6_
  - [x] 10.3 `BadgeSnippet`: Markdown snippet, Copy button with live-region feedback and the blocked-clipboard fallback,
    badge preview for live certificates only.
    - _Requirements: 11.1, 11.2, 11.3, 11.4_
  - [x] 10.4 Mount both on the certificate and on the landing page's recorded certificate; check 1440, 1280 and 400 px, keyboard
    navigation and reduced motion.
    - _Requirements: 7.5, 8.4_
  - [x] 10.5 Component tests: download calls the builder, confirmation appears for an autopsy with unknown sections and
    "Cancel" builds nothing, copy fallback.
    - _Requirements: 7.1, 9.2, 9.3, 11.3_

- [ ] 11. Manual end-to-end check
  - Generate a kit for one recorded snapshot, unzip it into a copy of that repository, open it in Kiro IDE and Kiro CLI,
    confirm the hooks load (CLI V3 for the CLI) and the `revival` spec lists its tasks in the expected order. Record
    any format difference in `design.md`.
  - Done headlessly: every generated hook file validates against the v1 schema (Property 8); on Kiro CLI 3.7.1 a
    scratch copy with the generated kit loaded `revival-verify-on-change.json` and ran its command after a file write.
  - Still needs a human: open a generated kit in Kiro IDE and confirm the two hooks appear in the Hooks panel without a
    "Legacy hook" label and fire; confirm the `revival` spec lists its tasks in order in the IDE; confirm
    `revival-verify-after-task.json` (PostTaskExec) fires when a task finishes, in the IDE and in the CLI.
  - _Requirements: 6.1, 6.4, 8.1_

- [ ] 12. Deploy
  - Push to `main`, check `/api/badge?repo=...` on the public URL (headers, image renders inside a README preview), and
    one kit download on the live certificate.
  - _Requirements: 7.1, 10.1, 10.4_

- [x] 13. Green baseline task (fix from the handlebars-layouts resurrection)
  - Cause: the kit for `shannonmoeller/handlebars-layouts` (gulp 3, `primordials is not defined` on Node 24) said "tests must
    pass after each task" and "one major upgrade per task", so task 1 (bump Node) could never pass and the revival stalled.
  - [x] 13.1 `plan.ts`: the `baseline` group, task 1 in every kit with no finding; later tasks shift by one; requirement 1 of the
    generated spec is the baseline, finding kinds start at 2; runtime task confirms instead of bumping when the baseline already moved.
    - _Requirements: 3.1, 3.2, 3.3, 3.9, 3.13_
  - [x] 13.2 `render-spec.ts`: baseline requirement, "Baseline" section in the generated `design.md`, baseline verification step,
    test-count check in every later verification step. `render-steering.ts`: the baseline exemption and the strict rules after it.
    - _Requirements: 2.2, 2.5, 3.12, 3.13, 5.2_
  - [x] 13.3 Tests: update Properties 4, 5 and 6 and the plan examples; add Property 16; regenerate `fixtures/kits/` from the
    recorded snapshots with `npm run fixtures:check -- --update`.
    - _Requirements: 3.9, 3.13, 5.2_

- [x] 14. Judge round 1, batch 2: safer, reproducible, consistent kit
  - [x] 14.1 Hooks run only the test command (command actions); no install anywhere automatic. Baseline task: lifecycle
    scripts, `--ignore-scripts`, isolated environment; policy and the "How to use it with Kiro" panel say the same.
    - _Requirements: 6.2, 6.3, 8.1, 13.1, 13.2, 13.3, 13.4_
  - [x] 14.2 Untrusted text as data: `text.ts` `data()` helper and 200-character cap; used for deprecation messages,
    evidence and finding titles; policy line.
    - _Requirements: 14.1, 14.2, 14.3, 14.4_
  - [x] 14.3 `Autopsy.commit`; design and baseline task record the SHA and tell Kiro to check it out.
    - _Requirements: 15.1, 15.2, 15.3, 15.4_
  - [x] 14.4 No-tests consistency: the baseline task is clean install plus smoke test and cites `no-tests:repo`; the
    safety-net group is gone; Requirement 1 covers it; the policy allows reordering for peer dependencies.
    - _Requirements: 3.1, 3.2, 3.9, 3.13, 5.2_
  - [x] 14.5 `render-agent.ts` and `.kiro/agents/reviver.json`; `.kiro/agents/coroner.json` for this repository.
    - _Requirements: 6.4, 16.1, 16.2, 16.3, 16.4, 16.5_
  - [x] 14.6 Version sources in `design.md` and the task evidence lines.
    - _Requirements: 17.1, 17.2_
  - [x] 14.7 Properties 17 to 22 and the updated Properties 4, 5, 6, 8, 9 and 16; expected kits regenerated with
    `npm run fixtures:check -- --update`.
    - _Requirements: 3.1-3.13, 6.1-6.6, 13-17_

