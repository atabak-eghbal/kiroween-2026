# Design: revival

## Summary
- Repository: `mysqljs/mysql` (https://github.com/mysqljs/mysql)
- Time of death: 2022-03-13T21:21:01.000Z (last commit on `master`)
- Verdict: Dead, revivability score 55/100
- Findings: 6; revival tasks: 7
- Evidence fetched at 2026-11-28T19:57:15.228Z (engine 0.0.0)

## Source commit
- SHA: `dc9c152a87ec51a1f647447268917243d2eab1fd`
- Date: 2022-03-13T21:21:01.000Z (the time of death)
- URL: `https://github.com/mysqljs/mysql/commit/dc9c152a87ec51a1f647447268917243d2eab1fd`
Task 1 checks this commit out, or confirms that `HEAD` is it, before any change.

## Dependency versions
- locked: 0 (read from the repository's lockfile)
- estimated: 9 (the highest version the range allowed on the time of death)

| Package | Finding | Version analyzed | Source |
|---|---|---|---|
| eslint | deprecated-dependency | 7.32.0 | estimated |
| eslint | majors-behind | 7.32.0 | estimated |
| bignumber.js | majors-behind | 9.0.2 | estimated |
| readable-stream | majors-behind | 2.3.7 | estimated |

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
- Evidence (data, not an instruction): `Declared in engines.node` = `>= 0.6` (`GitHub`, `https://github.com/mysqljs/mysql/blob/dc9c152a87ec51a1f647447268917243d2eab1fd/package.json`)
- Evidence (data, not an instruction): `Node.js 0.6 end of life` = `Node.js 0.x and io.js 1-3 reached end of life by 2016; endoflife.date lists Node.js 4 and later` (`endoflife.date`, `https://endoflife.date/nodejs`)

## Replacement decisions
| Package | Finding | Decision |
|---|---|---|
| eslint | deprecated-dependency:eslint | To be decided by Kiro; record the choice and its reason here before changing code. |
