# Design: revival

## Summary
- Repository: `request/request-promise` (https://github.com/request/request-promise)
- Time of death: 2020-07-22T01:36:14.000Z (last commit on `master`)
- Verdict: Fossilized, revivability score 0/100
- Findings: 19; revival tasks: 20
- Evidence fetched at 2026-11-28T19:56:02.655Z (engine 0.0.0)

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
- Evidence: Declared in engines.node: >=0.10.0 (GitHub, https://github.com/request/request-promise/blob/4bc186dec9e32bdfe0c4944e50f7ad3e65bb7037/package.json)
- Evidence: Node.js 0.10 end of life: Node.js 0.x and io.js 1-3 reached end of life by 2016; endoflife.date lists Node.js 4 and later (endoflife.date, https://endoflife.date/nodejs)

## Replacement decisions
| Package | Finding | Decision |
|---|---|---|
| request | deprecated-dependency:request | Suggested: native `fetch` (or `undici` for streams and agents). Replace `request(opts, cb)` with `await fetch(url, init)`; check redirects, timeouts and streaming. |
| rimraf | deprecated-dependency:rimraf | To be decided by Kiro; record the choice and its reason here before changing code. |
