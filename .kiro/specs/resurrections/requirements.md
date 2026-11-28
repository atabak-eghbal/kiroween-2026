# Requirements: resurrections

## Introduction
Séance claims that its revival kit lets Kiro bring a dead repository back. This slice puts the proof on the landing
page: a recorded, real resurrection shown as a before card and an after card. The facts live in
`fixtures/resurrections/<owner>__<repo>.json`, are bundled at build time and cause no network call. It builds on
`autopsy-core` and `revival-kit` and changes nothing in the diagnosis engine or the kit generator.

Terms used here, besides the product vocabulary: a **resurrection** is one recorded data file; the **before card**
shows the repository as found; the **after card** shows it after Kiro followed the kit.

## Requirement 1: Typed, validated resurrection data
**User story:** As a maintainer, I want the recorded facts validated at load time, so that a malformed file fails
the build instead of showing wrong numbers.

#### Acceptance criteria
1. THE SYSTEM SHALL provide a loader in `src/web/resurrections.ts` that bundles every
   `fixtures/resurrections/*.json` at build time and performs no network call.
2. THE SYSTEM SHALL validate each file with a zod schema (`schemaVersion` 1, repository, upstream commit date,
   autopsy score, verdict and findings count, before and after runs, revival facts, fork and CI run URLs) and
   SHALL return typed values.
3. IF a file does not match the schema, THEN THE SYSTEM SHALL fail loudly at load time, naming the file, so that
   the problem is caught by the tests and the build.
4. THE SYSTEM SHALL accept only `https://github.com/` URLs for the upstream, fork and CI run links.
5. THE SYSTEM SHALL sort resurrections by repository name so that the order is deterministic.

## Requirement 2: "Raised from the dead" section
**User story:** As a visitor, I want to see a real before and after within five seconds, so that I believe the
revival kit works.

#### Acceptance criteria
1. THE SYSTEM SHALL render a section headed "Raised from the dead" on the landing page, below the recorded
   certificate, with one before card and one after card for each resurrection.
2. THE SYSTEM SHALL keep `kriskowal/q` as the featured certificate; the section SHALL NOT change which certificate is
   shown first.
3. THE SYSTEM SHALL show in the before card: the repository, the date of the last upstream commit, the autopsy score
   and verdict as a link to the recorded certificate, the install exit code, and the test failure with its exact
   error line.
4. THE SYSTEM SHALL show in the after card: a clean install, the passing test count from the data
   (for example "17/17 tests passing"), a link to the revived fork and a link to the green CI run.
5. THE SYSTEM SHALL show one plain line stating that the first attempt stalled and that the kit gained its
   baseline task, taken from the data.
6. THE SYSTEM SHALL place the before card first, then the after card, with a visible label on each ("Before",
   "After") so that the order does not depend on colour alone.
7. WHEN there are no resurrections, THE SYSTEM SHALL omit the section.

## Requirement 3: Recorded certificate link and switcher
**User story:** As a visitor, I want the before card's score to open the autopsy it came from.

#### Acceptance criteria
1. THE SYSTEM SHALL offer every recorded snapshot in the landing page switcher, including
   `shannonmoeller/handlebars-layouts`.
2. WHEN the landing page is opened with `?autopsy=<owner>__<repo>` for a recorded snapshot, THE SYSTEM SHALL show
   that certificate; otherwise it SHALL show the featured one.
3. THE SYSTEM SHALL link the before card's score and verdict to `/?autopsy=<owner>__<repo>`, which scrolls the
   recorded certificate into view without a network call.

## Requirement 4: Claims integrity
**User story:** As a reviewer, I want every number in the section to be traceable, so that nothing is invented.

#### Acceptance criteria
1. THE SYSTEM SHALL render every number, date, exit code, error line and URL in the section from the data file,
   and SHALL NOT hard-code any of them.
2. THE SYSTEM SHALL fail a test WHEN a resurrection's autopsy score, verdict or findings count differs from
   `fixtures/expected/<owner>__<repo>.json`.
3. THE SYSTEM SHALL fail a test WHEN `revival.testsAfter` differs from `after.test.passing`.
4. THE SYSTEM SHALL fail a test WHEN a resurrection has no matching expected autopsy or evidence snapshot.
5. THE SYSTEM SHALL fail a test WHEN the after run does not show exit code 0 for install and test, or the CI
   conclusion is not `success`.

## Requirement 5: Design and accessibility
**User story:** As a visitor on any device, I want the proof to be readable and usable.

#### Acceptance criteria
1. THE SYSTEM SHALL use `--ecto` for revived and passing elements and `--blood` for the crash, with text colours that
   meet WCAG AA contrast on their backgrounds.
2. THE SYSTEM SHALL show the section with no horizontal scroll at 1440, 1280 and 400 px wide.
3. THE SYSTEM SHALL make every link in the section keyboard reachable with the visible focus ring.
4. THE SYSTEM SHALL use no motion in the section, so that reduced-motion settings need no special case.
5. THE SYSTEM SHALL use spooky wording in the heading and labels only, never in numbers or in the explanation line.
