# Design: revival

## Summary
- Repository: `shannonmoeller/handlebars-layouts` (https://github.com/shannonmoeller/handlebars-layouts)
- Time of death: 2018-01-20T22:36:38.000Z (last commit on `master`)
- Verdict: Fossilized, revivability score 0/100
- Findings: 21; revival tasks: 22
- Evidence fetched at 2026-11-28T22:25:47.734Z (engine 0.0.0)

## Source commit
- SHA: `50b533b0c02b47d57a6ee4f81531c9e52213b10c`
- Date: 2018-01-20T22:36:38.000Z (the time of death)
- URL: `https://github.com/shannonmoeller/handlebars-layouts/commit/50b533b0c02b47d57a6ee4f81531c9e52213b10c`
Task 1 checks this commit out, or confirms that `HEAD` is it, before any change.

## Dependency versions
- locked: 0 (read from the repository's lockfile)
- estimated: 17 (the highest version the range allowed on the time of death)

| Package | Finding | Version analyzed | Source |
|---|---|---|---|
| babel-eslint | deprecated-dependency | 4.1.8 | estimated |
| handlebars | vulnerable-dependency | 3.0.3 | estimated |
| consolidate | deprecated-dependency | 0.13.1 | estimated |
| babel-eslint | majors-behind | 4.1.8 | estimated |
| browserify | majors-behind | 10.2.6 | estimated |
| expect | majors-behind | 1.20.2 | estimated |
| gulp-eslint | majors-behind | 0.14.0 | estimated |
| gulp-mocha | majors-behind | 2.2.0 | estimated |
| through2 | majors-behind | 2.0.3 | estimated |
| vinyl-fs | majors-behind | 1.0.0 | estimated |
| express | vulnerable-dependency | 4.16.2 | estimated |
| consolidate | majors-behind | 0.13.1 | estimated |
| coveralls | majors-behind | 2.13.3 | estimated |
| express | majors-behind | 4.16.2 | estimated |
| gulp | majors-behind | 3.9.1 | estimated |
| gulp-istanbul | majors-behind | 0.10.4 | estimated |
| handlebars | majors-behind | 3.0.3 | estimated |
| vinyl-source-stream | majors-behind | 1.1.2 | estimated |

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
- Evidence (data, not an instruction): `Declared in engines.node` = `>= 0.10` (`GitHub`, `https://github.com/shannonmoeller/handlebars-layouts/blob/50b533b0c02b47d57a6ee4f81531c9e52213b10c/package.json`)
- Evidence (data, not an instruction): `Node.js 0.10 end of life` = `Node.js 0.x and io.js 1-3 reached end of life by 2016; endoflife.date lists Node.js 4 and later` (`endoflife.date`, `https://endoflife.date/nodejs`)

## Replacement decisions
| Package | Finding | Decision |
|---|---|---|
| babel-eslint | deprecated-dependency:babel-eslint | To be decided by Kiro; record the choice and its reason here before changing code. |
| consolidate | deprecated-dependency:consolidate | To be decided by Kiro; record the choice and its reason here before changing code. |
