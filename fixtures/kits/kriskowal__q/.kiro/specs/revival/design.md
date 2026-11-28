# Design: revival

## Summary
- Repository: `kriskowal/q` (https://github.com/kriskowal/q)
- Time of death: 2021-09-15T14:47:43.000Z (last commit on `master`)
- Verdict: Long dead, revivability score 35/100
- Findings: 10; revival tasks: 11
- Evidence fetched at 2026-11-28T19:57:29.601Z (engine 0.0.0)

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
- Evidence: Declared in engines.node: >=0.6.0 (GitHub, https://github.com/kriskowal/q/blob/d180f4a0b22499607ac750b56766c8829d6bff43/package.json)
- Evidence: Node.js 0.6 end of life: Node.js 0.x and io.js 1-3 reached end of life by 2016; endoflife.date lists Node.js 4 and later (endoflife.date, https://endoflife.date/nodejs)

## Replacement decisions
| Package | Finding | Decision |
|---|---|---|
| jasmine-node | deprecated-dependency:jasmine-node | To be decided by Kiro; record the choice and its reason here before changing code. |
