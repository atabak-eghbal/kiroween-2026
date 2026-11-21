---
inclusion: fileMatch
fileMatchPattern: ["**/*.test.ts", "**/*.test.tsx", "src/core/**", "src/sources/**"]
---

# Testing policy

## Property-based tests are the default for `src/core/`
- Every correctness property listed in a spec's `design.md` gets a fast-check test in a `*.property.test.ts` file,
  with a comment naming the property and the requirement it validates (`// Property 3, validates 2.4`).
- Use at least 200 runs per property (`{ numRuns: 200 }`) in CI; keep each property test under 2 seconds.
- Build generators from the domain: arbitrary semver versions, ranges, publish timelines, dependency maps, and
  evidence snapshots. Put shared generators in `src/core/test-arbitraries.ts`.
- When a property fails, keep the shrunk counterexample as a named example test so it never regresses.

## Example tests
- Use example tests for specific real-world cases (a known dead repository's snapshot, a tricky range like
  `^0.x`, `*`, `latest`, git URLs, `file:` and `workspace:` specifiers).
- Source fetchers are tested against recorded HTTP responses in `fixtures/http/`.

## Snapshot regression
- `npm run fixtures:check` runs `diagnose` on every snapshot in `fixtures/evidence/` and compares the result with
  the stored expected autopsy. Any change to `src/core/` must keep it green or update expectations deliberately,
  with the reason in the commit message.

## Never
- Never call real APIs in tests.
- Never weaken a property to make it pass without updating the requirement it validates.
