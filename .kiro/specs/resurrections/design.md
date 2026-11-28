# Design: resurrections

## Overview
A static, build-time data path: `fixtures/resurrections/*.json` → zod loader → landing page component. Nothing calls
the network, and nothing in `src/core/` changes. The numbers shown are the file's own; integrity tests compare the
file with the expected autopsy.

```mermaid
flowchart LR
  R[fixtures/resurrections/*.json] -->|import.meta.glob| L[web/resurrections.ts zod]
  L --> C[web/components/Resurrections.tsx]
  C --> P[routes/Landing.tsx below the certificate]
  E[fixtures/expected/*.json] -.->|tests only| T[resurrections.test.ts]
  L -.-> T
```

## Layout (additions to `structure.md`)
```
fixtures/resurrections/            Recorded facts of real resurrections (<owner>__<repo>.json)
src/web/resurrections.ts           ResurrectionSchema, parseResurrection, RESURRECTIONS
src/web/components/Resurrections.tsx   "Raised from the dead" section
```

## Data model
```ts
type Resurrection = {
  schemaVersion: 1; repo: string; upstreamUrl: string;
  lastUpstreamCommit: { sha: string; date: string };            // date is YYYY-MM-DD
  autopsy: { snapshot: string; score: number; verdict: Verdict; findings: number };
  before: { node: string; install: { exitCode: number }; test: { exitCode: number; error: string } };
  revival: { agent: string; tasks: number; commits: number; firstAttempt: string; testsBefore: number; testsAfter: number };
  after: { node: string; install: { exitCode: number }; test: { exitCode: number; passing: number };
           fork: string; ciRun: { url: string; conclusion: string } };
  recordedAt: string;
};
```
`key` (the file name without `.json`, `owner__repo`) is added by the loader and used for the certificate link.

## Components
- **`parseResurrection(json)`**: pure, throws a `ZodError`; the loader wraps it to name the file (Requirement 1.3).
- **`RESURRECTIONS`**: parsed, sorted array. A malformed file throws at import, so tests and the build fail.
- **`Resurrections`**: props `{ items: Resurrection[] }` (default `RESURRECTIONS`). Renders nothing for an empty list.
  Each item is an `<article>` with a heading `owner/repo`, then a two-column grid (one column below `md`): the before
  card, a visible arrow, the after card.
  - Before card: label "Before" in a `--blood` badge (white text), the last upstream commit date, a link
    "score/verdict" to `/?autopsy=<key>`, `npm install` exit code, and the test error line in a mono block with a
    `--blood` left border and `--bone` text (blood text on dark fails AA for small text).
  - After card: label "After" in an `--ecto` badge (night text), "Install clean" (install exit code 0),
    "`{passing}/{testsAfter} tests passing`" (testsAfter is the total), fork link and CI run link.
  - One line under the pair: the data's `firstAttempt` text, introduced by "First attempt:".
- **Landing**: the selected certificate comes from the `autopsy` search parameter, else the featured one; the
  switcher buttons write the parameter. When the parameter changes, the certificate section scrolls into view
  (`behavior: 'auto'`, so no animation).

## Correctness properties
Property 1: Schema round trip. *For any* object built from the schema's types, a valid resurrection parses to itself,
and removing or corrupting any required field makes it fail. **Validates: 1.2, 1.3**

Property 2: Only GitHub links. *For any* URL field that is not an `https://github.com/` URL, parsing fails.
**Validates: 1.4**

Property 3: Data in, text out. *For any* valid resurrection, the rendered section contains its score, verdict, last
commit date, error line, passing count, fork URL and CI URL, each taken from the data. **Validates: 2.3, 2.4, 4.1**

Property 4: The recorded files agree with the autopsy. Every file in `fixtures/resurrections/` has the score, verdict
and findings count of its `fixtures/expected/` autopsy, and `testsAfter` equals `after.test.passing`.
**Validates: 4.2, 4.3, 4.4, 4.5**

Property 5: Order is deterministic. *For any* permutation of the input files, the loader returns the same order.
**Validates: 1.5**

## Error handling
A bad data file fails at import (tests and `npm run build`), never at runtime in a visitor's browser, because the
files are bundled and validated by the same code in CI. The section is omitted for an empty list.

## Testing strategy
Properties 1, 2, 3 and 5 are fast-check tests in `src/web/resurrections.property.test.ts` (200 runs). Property 4 is
an example test over the real files in `src/web/resurrections.test.ts` (it reads the bundled files and the expected
autopsies, no network). Component tests (`Resurrections.test.tsx`, jsdom) cover the cards, the links, the
first-attempt line, the empty list and the switcher offering `shannonmoeller/handlebars-layouts`. Layout, focus and
reduced motion are checked manually at 1440, 1280 and 400 px (noted in the tasks).
