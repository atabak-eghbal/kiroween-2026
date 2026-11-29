# Implementation plan: autopsy-core

- [x] 1. Scaffold the project
  - Vite + React + TypeScript (strict), Tailwind CSS v4, React Router, Vitest, fast-check, zod, semver, ESLint.
  - npm scripts: `dev`, `build`, `typecheck`, `lint`, `test`, `fixtures:check`; `vercel.json` with SPA rewrites
    that leave `/api/*` alone; `.env.example` with `GITHUB_TOKEN`.
  - Folder layout from `structure.md` with placeholder modules.
  - _Requirements: 9.1_

- [x] 2. Core types and repository references
  - [x] 2.1 Write `src/core/types.ts` with zod schemas for `Evidence`, `Finding`, `Autopsy`.
    - _Requirements: 6.1_
  - [x] 2.2 Implement `src/core/repo-ref.ts` (`parseRepoRef`).
    - _Requirements: 1.1, 1.2, 1.3_
  - [x] 2.3 Property tests for Properties 1 and 2.
    - _Requirements: 1.1, 1.2, 1.3_

- [x] 3. Era resolution
  - [x] 3.1 Implement `src/core/era.ts` including non-registry specifiers and `npm:` aliases.
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_
  - [x] 3.2 Shared arbitraries in `src/core/test-arbitraries.ts` (versions, ranges, publish timelines).
  - [x] 3.3 Property tests for Properties 3 and 4; example tests for `^0.x`, `*`, `latest`, git and `file:` specs.
    - _Requirements: 3.1-3.5_

- [x] 4. Detectors
  - [x] 4.1 `node-target.ts` and `findings/runtime-eol.ts`.
    - _Requirements: 4.1_
  - [x] 4.2 `findings/deprecated-dependency.ts` and `findings/missing-dependency.ts`.
    - _Requirements: 4.2, 4.3_
  - [x] 4.3 `findings/majors-behind.ts` and `findings/vulnerable-dependency.ts`.
    - _Requirements: 4.4, 4.5_
  - [x] 4.4 `findings/dead-ci.ts`, `findings/no-lockfile.ts`, `findings/no-tests.ts`.
    - _Requirements: 4.6, 4.7, 4.8_
  - [x] 4.5 Example tests for each detector.
    - _Requirements: 4.1-4.9_
  - [x] 4.6 Node targets below 4 (Node 0.x, io.js 1-3) are end of life without a cycle lookup; example and Property 11
    tests; expected autopsies and kits regenerated (the evidence snapshots are unchanged).
    - _Requirements: 4.1_
  - [x] 4.7 `src/core/package-manager.ts` and `Autopsy.packageManager`; example tests and Property 12; expected
    autopsies and kits regenerated.
    - _Requirements: 4.13_

- [x] 5. Score, verdict and diagnose
  - [x] 5.1 Implement `score.ts` with per-kind caps, age penalty and exact deduction split.
    - _Requirements: 5.1, 5.2, 5.3_
  - [x] 5.2 Implement `diagnose.ts` (resolve, detect, score, sort, assemble; 150-dependency cap).
    - _Requirements: 2.2, 2.3, 4.9, 4.10, 6.3, 6.4_
  - [x] 5.3 Evidence arbitrary; property tests for Properties 5-10.
    - _Requirements: 2.2, 2.3, 4.9, 4.10, 5.1, 5.2, 6.4_

- [x] 6. Checkpoint: all core tests green, `npm run typecheck` clean. Ask the user to review the scoring output on
  two hand-written evidence examples before continuing.

- [x] 7. Evidence sources
  - [x] 7.1 `sources/github.ts` (repo, last commit, tree, package.json, `.nvmrc`, `.travis.yml`) with error mapping
    for 404, private and rate limits.
    - _Requirements: 2.1, 2.6, 2.7, 2.9_
  - [x] 7.2 `sources/npm.ts` (packument → `PackageFacts`, scoped names, 404 → missing).
    - _Requirements: 2.2, 4.3_
  - [x] 7.3 `sources/osv.ts` (querybatch in chunks of 100, vuln details capped at 50) and `sources/endoflife.ts`.
    - _Requirements: 2.4, 2.5_
  - [x] 7.4 `sources/collect.ts` with the concurrency pool, timeouts and partial results.
    - _Requirements: 2.1-2.5, 2.8_
  - [x] 7.5 Fetcher tests on recorded HTTP responses in `fixtures/http/`.
    - _Requirements: 2.1-2.9_

- [x] 8. API
  - [x] 8.1 `api/autopsy.ts` with input validation, error mapping and the cache header; `api/health.ts`.
    - _Requirements: 6.1, 6.2, 6.3, 9.2_
  - [x] 8.2 Handler tests with an injected fake `fetch` for every row of the error table.
    - _Requirements: 2.6-2.9, 6.1, 6.2_

- [x] 9. Recorded snapshots
  - [x] 9.1 `scripts/record-evidence.ts owner/repo` writing `fixtures/evidence/<owner>__<repo>.json`.
    - _Requirements: 7.1_
  - [x] 9.2 Record three curated dead repositories (the user picks them; each must have a root `package.json`,
    no commits for 3+ years, and at least two different finding kinds) and store expected autopsies for
    `fixtures:check`.
    - _Requirements: 7.2_

- [ ] 10. Death certificate UI
  - [ ] 10.1 Design tokens, fonts and base layout from `design-system.md`.
    - _Requirements: 8.5_
  - [ ] 10.2 `<Certificate>`: header, time of death and age, verdict stamp, score with breakdown, causes of death
    cards, dependency table, unknown-section notice, truncation notice.
    - _Requirements: 5.1, 5.3, 8.2_
  - [ ] 10.3 Landing route with the input and a featured recorded certificate (no network).
    - _Requirements: 7.2, 7.3_
  - [ ] 10.4 `/r/:owner/:repo` route with the loading séance and the error banner.
    - _Requirements: 8.1, 8.3, 8.4_
  - [ ] 10.5 Check 1440, 1280 and 400 px, keyboard navigation and reduced motion.
    - _Requirements: 8.5_

- [ ] 11. Deploy
  - Vercel project linked to the GitHub repository, `GITHUB_TOKEN` set, `/api/health` and one live autopsy checked
    on the public URL.
  - _Requirements: 9.1, 9.2_

- [x] 12. Lockfile-pinned versions (judge round 1; bower/bower scanned handlebars 4.7.8 from the range while `yarn.lock` pins 4.5.3)
  - [x] 12.1 `Evidence.lockfile` (optional), `ResolvedDep.versionSource`, `Autopsy.commit` in `types.ts`; `src/core/lockfile.ts`
    parsers for `package-lock.json` v1-3 and Yarn 1 `yarn.lock`.
    - _Requirements: 2.13, 3.7_
  - [x] 12.2 `resolveAtDeath` takes the locked version; `diagnose` and `collect` pass it, so findings and OSV queries use it;
    "Version analyzed" evidence in the three version-based detectors.
    - _Requirements: 3.6, 3.7, 3.8_
  - [x] 12.3 `fetchGithub` fetches the lockfile of the detected package manager inside the collection budget; `collect`
    stores the locked versions; failure marks the lockfile unknown.
    - _Requirements: 2.8, 2.13_
  - [x] 12.4 Dependency table shows a "Version source" label (`locked` or `estimated`).
    - _Requirements: 3.7_
  - [x] 12.5 Properties 13 and 14; example tests including the bower/bower handlebars 4.5.3 case built from a recorded
    `yarn.lock` snippet (`fixtures/http/`); expected autopsies and kits regenerated from the existing evidence.
    - _Requirements: 2.13, 3.6, 3.7, 3.8_

- [x] 13. Robust project input: GitHub spellings, npm packages and clear errors (reviewer design; changes the `repo`
  parameter, Requirement 1 and the 404 and 422 responses of Requirement 2)
  - [x] 13.1 Update requirements 1, 2.6-2.8, 2.14-2.16, 6.6 and 8.1, 8.4, 8.6, the design (input contract, error table,
    Properties 1, 2 and 15-18) and the two `landing-v2` cross-references.
    - _Requirements: 1.1-1.5, 2.6-2.8, 2.14-2.16, 6.6, 8.1, 8.4, 8.6_
  - [x] 13.2 Implement the pure classifier `parseProjectInput` and the GitHub-only `parseRepoRef` wrapper over one
    grammar, plus `parseRepositoryDeclaration`. Grammar examples and fast-check properties 1, 2 and 15, including
    length boundaries, scoped encoding and host lookalikes.
    - _Requirements: 1.1-1.5, 2.15_
  - [x] 13.3 Add the npm target resolver in `sources/npm.ts` and integrate it into `collect.ts` inside the one
    collection deadline (`collectProject`, root-name check in `fetchGithub`). Tests with injected `fetch` for
    precedence, request counts, directory handling, root identity, required versus optional failures; properties 16-18.
    - _Requirements: 2.6-2.8, 2.14-2.16_
  - [x] 13.4 Wire the handler, `SearchForm`, the `/p?name=` route and `guidance.ts` (error table, edit action,
    `npm_unavailable` retryable). Tests for direct navigation, retry, stale-request cancellation, error copy and API
    cache headers; `.js` on every relative import.
    - _Requirements: 6.5, 6.6, 8.1, 8.4, 8.6_
  - [x] 13.5 `typecheck`, `lint`, `test`, `build` and `fixtures:check` pass against the existing recordings, with no
    regenerated fixtures or changed expected numbers.
    - _Requirements: 6.1, 6.4_
