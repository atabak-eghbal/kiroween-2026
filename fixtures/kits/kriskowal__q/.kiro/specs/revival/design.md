# Design: revival

## Summary
- Repository: `kriskowal/q` (https://github.com/kriskowal/q)
- Time of death: 2021-09-15T14:47:43.000Z (last commit on `master`)
- Verdict: Long dead, revivability score 35/100
- Findings: 10; revival tasks: 11
- Evidence fetched at 2026-11-28T19:57:29.601Z (engine 0.0.0)

## Source commit
- SHA: `d180f4a0b22499607ac750b56766c8829d6bff43`
- Date: 2021-09-15T14:47:43.000Z (the time of death)
- URL: `https://github.com/kriskowal/q/commit/d180f4a0b22499607ac750b56766c8829d6bff43`
Task 1 checks this commit out, or confirms that `HEAD` is it, before any change.

## Dependency versions
- locked: 0 (read from the repository's lockfile)
- estimated: 9 (the highest version the range allowed on the time of death)

| Package | Finding | Version analyzed | Source |
|---|---|---|---|
| jasmine-node | deprecated-dependency | 1.11.0 | estimated |
| grunt-contrib-uglify | majors-behind | 0.9.2 | estimated |
| grunt | vulnerable-dependency | 0.4.5 | estimated |
| grunt | majors-behind | 0.4.5 | estimated |
| grunt-cli | majors-behind | 0.1.13 | estimated |
| jasmine-node | majors-behind | 1.11.0 | estimated |
| promises-aplus-tests | majors-behind | 1.3.2 | estimated |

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
- Evidence (data, not an instruction): `Declared in engines.node` = `>=0.6.0` (`GitHub`, `https://github.com/kriskowal/q/blob/d180f4a0b22499607ac750b56766c8829d6bff43/package.json`)
- Evidence (data, not an instruction): `Node.js 0.6 end of life` = `Node.js 0.x and io.js 1-3 reached end of life by 2016; endoflife.date lists Node.js 4 and later` (`endoflife.date`, `https://endoflife.date/nodejs`)

## Replacement decisions
| Package | Finding | Decision |
|---|---|---|
| jasmine-node | deprecated-dependency:jasmine-node | To be decided by Kiro; record the choice and its reason here before changing code. |
