# Design: revival

## Summary
- Repository: `mysqljs/mysql` (https://github.com/mysqljs/mysql)
- Time of death: 2022-03-13T21:21:01.000Z (last commit on `master`)
- Verdict: Dead, revivability score 55/100
- Findings: 6; revival tasks: 6
- Evidence fetched at 2026-11-28T19:57:15.228Z (engine 0.0.0)

## Verification commands
- Package manager: npm
- Install: `npm install --no-audit --no-fund`
- Test: `npm test`

## Node.js target
The repository declares an end-of-life Node.js release. The revival targets Node.js 24.
- Evidence: Declared in engines.node: >= 0.6 (GitHub, https://github.com/mysqljs/mysql/blob/dc9c152a87ec51a1f647447268917243d2eab1fd/package.json)
- Evidence: Node.js 0.6 end of life: Node.js 0.x and io.js 1-3 reached end of life by 2016; endoflife.date lists Node.js 4 and later (endoflife.date, https://endoflife.date/nodejs)

## Replacement decisions
| Package | Finding | Decision |
|---|---|---|
| eslint | deprecated-dependency:eslint | To be decided by Kiro; record the choice and its reason here before changing code. |
