---
inclusion: always
---

# Repository structure

```
.kiro/                  Kiro specs, steering, hooks (one JSON file per hook), agents, settings (committed)
api/                    Vercel Functions (thin HTTP handlers)
  autopsy.ts            GET /api/autopsy?repo=<GitHub repository or npm package>
  badge.ts              GET /api/badge?repo=owner/name (SVG)
src/
  core/                 Pure diagnosis engine (no I/O)
    types.ts            Evidence, Finding, Autopsy, Severity, Verdict
    project-input.ts    Classify pasted input as a GitHub repository or an npm package (input contract)
    repo-ref.ts         GitHub-only wrapper (parseRepoRef), repoKey, apiRepoParam
    npm-repository.ts   Registry repository declaration to a GitHub pair; npm_* error messages
    package-manager.ts  Detect npm, yarn or pnpm from the tree paths
    lockfile.ts         Parse package-lock.json (v1-3) and yarn.lock (v1) into locked versions of direct dependencies
    locked.ts           Locked versions and lockfile name read from an evidence snapshot
    era.ts              Era-resolved version logic
    findings/           One file per finding kind (eol-runtime.ts, deprecated-dep.ts, ...)
    score.ts            Revivability score and verdict bands
    diagnose.ts         Evidence -> Autopsy
    kit/                Revival kit generator (pure): plan, render-spec/steering/hooks/agent, build-kit
    badge.ts            Revivability badge SVG
  sources/              Evidence fetchers (injected fetch, zod-validated)
    github.ts
    npm.ts              Dependency facts and npm package -> repository resolution
    osv.ts
    endoflife.ts
    collect.ts          Gathers all evidence for one repository
  handlers/             HTTP handler logic called by api/ (kept out of api/ so tests are not deployed)
  web/                  React app
    routes/             Landing, certificate (/r/:owner/:repo), npm package (/p?name=), not found
    components/
    kit/                Revival kit download (zip.ts, KitPanel) and README badge snippet
    resurrections.ts    Zod-validated loader for fixtures/resurrections (used by components/Resurrections.tsx)
    revived/            In-browser demo of the revived handlebars-layouts fork (demo.ts, pure render; used by components/RevivedDemo.tsx)
    styles/
fixtures/
  evidence/             Recorded evidence snapshots (<owner>__<repo>.json)
  expected/             Expected autopsies for fixtures:check
  kits/                 Expected revival kits for fixtures:check
  http/                 Recorded raw HTTP responses for source tests
  resurrections/        Recorded facts of real resurrections (<owner>__<repo>.json), shown on the landing page
scripts/
  record-evidence.ts    Records an evidence snapshot for a repository
mcp/                    Read-only MCP server (stdio): tools.ts handlers, summary.ts, server.ts; tests next to them
powers/
  seance/               Kiro Power (Agent Plugins): plugin.json, mcp.json, skills/seance/SKILL.md, server/seance-mcp.mjs (built by `npm run build:mcp`)
docs/
  how-we-used-kiro.md   Public narrative of how Kiro was used to build Séance (linked from README.md)
  power-demo.md         Transcript of kiro-cli calling the Power's MCP tools
```

## Conventions
- Tests sit next to the code: `foo.test.ts` for examples, `foo.property.test.ts` for property-based tests.
- One finding kind per file in `src/core/findings/`, each exporting `detect(evidence, ctx): Finding[]`.
- Recorded fixtures are committed. Tests never hit the network.
- Keep this file in sync when a new top-level folder or module is added.
