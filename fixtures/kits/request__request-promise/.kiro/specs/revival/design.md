# Design: revival

## Summary
- Repository: `request/request-promise` (https://github.com/request/request-promise)
- Time of death: 2020-07-22T01:36:14.000Z (last commit on `master`)
- Verdict: Fossilized, revivability score 1/100
- Findings: 18; revival tasks: 18
- Evidence fetched at 2026-11-28T19:56:02.655Z (engine 0.0.0)

## Verification commands
- Package manager: npm
- Install: `npm install --no-audit --no-fund`
- Test: `npm test`

## Replacement decisions
| Package | Finding | Decision |
|---|---|---|
| request | deprecated-dependency:request | Suggested: native `fetch` (or `undici` for streams and agents). Replace `request(opts, cb)` with `await fetch(url, init)`; check redirects, timeouts and streaming. |
| rimraf | deprecated-dependency:rimraf | To be decided by Kiro; record the choice and its reason here before changing code. |
