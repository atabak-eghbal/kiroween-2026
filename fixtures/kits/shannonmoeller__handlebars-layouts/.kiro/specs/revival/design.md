# Design: revival

## Summary
- Repository: `shannonmoeller/handlebars-layouts` (https://github.com/shannonmoeller/handlebars-layouts)
- Time of death: 2018-01-20T22:36:38.000Z (last commit on `master`)
- Verdict: Fossilized, revivability score 0/100
- Findings: 21; revival tasks: 22
- Evidence fetched at 2026-11-28T22:25:47.734Z (engine 0.0.0)

## Verification commands
- Package manager: npm
- Install: `npm install --no-audit --no-fund`
- Test: `npm test`

## Baseline
Task 1 gets the existing test suite green on Node.js 24. Kiro records the result here when that task is done; every later task keeps this test count or explains the change.
- Test count: not yet recorded
- Toolchain changes: not yet recorded

## Node.js target
The repository declares an end-of-life Node.js release. The revival targets Node.js 24.
- Evidence: Declared in engines.node: >= 0.10 (GitHub, https://github.com/shannonmoeller/handlebars-layouts/blob/50b533b0c02b47d57a6ee4f81531c9e52213b10c/package.json)
- Evidence: Node.js 0.10 end of life: Node.js 0.x and io.js 1-3 reached end of life by 2016; endoflife.date lists Node.js 4 and later (endoflife.date, https://endoflife.date/nodejs)

## Replacement decisions
| Package | Finding | Decision |
|---|---|---|
| babel-eslint | deprecated-dependency:babel-eslint | To be decided by Kiro; record the choice and its reason here before changing code. |
| consolidate | deprecated-dependency:consolidate | To be decided by Kiro; record the choice and its reason here before changing code. |
