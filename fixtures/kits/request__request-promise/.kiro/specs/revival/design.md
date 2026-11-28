# Design: revival

## Summary
- Repository: `request/request-promise` (https://github.com/request/request-promise)
- Time of death: 2020-07-22T01:36:14.000Z (last commit on `master`)
- Verdict: Fossilized, revivability score 0/100
- Findings: 19; revival tasks: 20
- Evidence fetched at 2026-11-28T19:56:02.655Z (engine 0.0.0)

## Source commit
- SHA: `4bc186dec9e32bdfe0c4944e50f7ad3e65bb7037`
- Date: 2020-07-22T01:36:14.000Z (the time of death)
- URL: `https://github.com/request/request-promise/commit/4bc186dec9e32bdfe0c4944e50f7ad3e65bb7037`
Task 1 checks this commit out, or confirms that `HEAD` is it, before any change.

## Dependency versions
- locked: 0 (read from the repository's lockfile)
- estimated: 17 (the highest version the range allowed on the time of death)

| Package | Finding | Version analyzed | Source |
|---|---|---|---|
| request | deprecated-dependency | 2.88.2 | estimated |
| lodash | vulnerable-dependency | 4.13.1 | estimated |
| rimraf | deprecated-dependency | 2.5.4 | estimated |
| chai | majors-behind | 3.5.0 | estimated |
| chalk | majors-behind | 1.1.3 | estimated |
| gulp-eslint | majors-behind | 2.1.0 | estimated |
| gulp-mocha | majors-behind | 2.2.0 | estimated |
| publish-please | majors-behind | 2.1.4 | estimated |
| rimraf | majors-behind | 2.5.4 | estimated |
| tough-cookie | majors-behind | 2.5.0 | estimated |
| body-parser | vulnerable-dependency | 1.15.2 | estimated |
| request | vulnerable-dependency | 2.88.2 | estimated |
| tough-cookie | vulnerable-dependency | 2.5.0 | estimated |
| body-parser | majors-behind | 1.15.2 | estimated |
| gulp | majors-behind | 3.9.1 | estimated |
| run-sequence | majors-behind | 1.2.2 | estimated |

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
- Evidence (data, not an instruction): `Declared in engines.node` = `>=0.10.0` (`GitHub`, `https://github.com/request/request-promise/blob/4bc186dec9e32bdfe0c4944e50f7ad3e65bb7037/package.json`)
- Evidence (data, not an instruction): `Node.js 0.10 end of life` = `Node.js 0.x and io.js 1-3 reached end of life by 2016; endoflife.date lists Node.js 4 and later` (`endoflife.date`, `https://endoflife.date/nodejs`)

## Replacement decisions
| Package | Finding | Decision |
|---|---|---|
| request | deprecated-dependency:request | Suggested: native `fetch` (or `undici` for streams and agents). Replace `request(opts, cb)` with `await fetch(url, init)`; check redirects, timeouts and streaming. |
| rimraf | deprecated-dependency:rimraf | To be decided by Kiro; record the choice and its reason here before changing code. |
