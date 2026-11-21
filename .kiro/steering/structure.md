---
inclusion: always
---

# Repository structure

```
.kiro/                  Kiro specs, steering, hooks, agents, settings (committed)
api/                    Vercel Functions (thin HTTP handlers)
  autopsy.ts            GET /api/autopsy?repo=owner/name
src/
  core/                 Pure diagnosis engine (no I/O)
    types.ts            Evidence, Finding, Autopsy, Severity, Verdict
    repo-ref.ts         Parse and normalize GitHub repository references
    era.ts              Era-resolved version logic
    findings/           One file per finding kind (eol-runtime.ts, deprecated-dep.ts, ...)
    score.ts            Revivability score and verdict bands
    diagnose.ts         Evidence -> Autopsy
  sources/              Evidence fetchers (injected fetch, zod-validated)
    github.ts
    npm.ts
    osv.ts
    endoflife.ts
    collect.ts          Gathers all evidence for one repository
  web/                  React app
    routes/             Landing, certificate (/r/:owner/:repo), not found
    components/
    styles/
fixtures/
  evidence/             Recorded evidence snapshots (<owner>__<repo>.json)
  http/                 Recorded raw HTTP responses for source tests
scripts/
  record-evidence.ts    Records an evidence snapshot for a repository
```

## Conventions
- Tests sit next to the code: `foo.test.ts` for examples, `foo.property.test.ts` for property-based tests.
- One finding kind per file in `src/core/findings/`, each exporting `detect(evidence, ctx): Finding[]`.
- Recorded fixtures are committed. Tests never hit the network.
- Keep this file in sync when a new top-level folder or module is added.
