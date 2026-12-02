<h1 align="center">Séance</h1>

<p align="center"><strong>Every dead repo has a cause of death. Séance finds it, then hands Kiro the revival plan.</strong></p>

<p align="center">
<a href="https://kiroween-2026-five.vercel.app">Live app</a> · <a href="https://youtu.be/VEZWY8f5j7c">Demo video</a> · <a href="https://github.com/atabak-eghbal/handlebars-layouts">Revived repo</a> · <a href="docs/how-we-used-kiro.md">How we used Kiro</a>
</p>

<p align="center">
<a href="https://youtu.be/VEZWY8f5j7c"><img src="docs/assets/demo-video.jpg" alt="Séance demo video (1:33)" width="640"></a>
</p>

## What it is and who it is for

Engineers who inherit or depend on an abandoned npm package must decide whether to fork and revive it, replace it, or accept the risk. Séance takes a GitHub repository URL and performs an autopsy from free public data. It returns a death certificate (time of death, verdict, revivability score, ranked causes of death, each with a source link) and a revival kit, a `.kiro/` folder with a spec, steering, hooks and a custom agent, which Kiro then uses to revive the repository.

## The proof: handlebars-layouts

[`shannonmoeller/handlebars-layouts`](https://github.com/shannonmoeller/handlebars-layouts) had its last commit on 2018-01-20. The autopsy and the revival are recorded in [`fixtures/resurrections/shannonmoeller__handlebars-layouts.json`](fixtures/resurrections/shannonmoeller__handlebars-layouts.json) and [`fixtures/expected/shannonmoeller__handlebars-layouts.json`](fixtures/expected/shannonmoeller__handlebars-layouts.json).

| | Before | After |
|---|---|---|
| Séance autopsy | Revivability score **0**, verdict **Fossilized**, **21** findings (14 majors behind, 2 deprecated dependencies, 2 vulnerable dependencies, 1 obsolete Node floor, 1 dead CI, 1 missing lockfile) | n/a |
| `npm install` on Node v24.22.3 | exit code 1 | exit code 0 |
| `npm test` on Node v24.22.3 | exit code 1: `ReferenceError: primordials is not defined` | exit code 0, **17 of 17** tests passing (the suite could not run before; no test was removed) |
| CI | none working | [GitHub Actions run 46199051912, conclusion: success](https://github.com/atabak-eghbal/handlebars-layouts/actions/runs/46199051912) |

Kiro (kiro-cli 3.7.1, headless) followed the generated kit through 22 tasks and made 22 commits, on the [`seance-revival` branch](https://github.com/atabak-eghbal/handlebars-layouts/tree/seance-revival). The first attempt stalled at task 1, because the kit's own policy demanded passing tests after every task and a fully broken repository cannot meet that. The generator now starts every revival spec with a baseline task, "Get the patient breathing", and the second attempt went green.

## How it works

1. **Paste** a public GitHub npm repository URL.
2. **Collect evidence** from GitHub, the npm registry, OSV.dev and endoflife.date. If a source fails, that section is marked unknown and the rest is still shown.
3. **Pin versions.** Direct dependencies use the version in `package-lock.json` (v1-v3) or `yarn.lock` (v1) when there is one. Otherwise the version is estimated: the highest version satisfying the range that was published on or before the time of death. Every dependency is labelled locked or estimated.
4. **Find causes of death.** A pure, deterministic engine ([`src/core/`](src/core)) emits findings: end-of-life runtime, an obsolete Node floor, deprecated or missing dependencies, major versions behind, known vulnerabilities, dead CI, no lockfile, no tests. Each finding carries evidence with a source link.
5. **Score.** A revivability heuristic from 0 to 100 (higher is easier to revive) maps to a verdict band, with the deductions shown.
6. **Generate the revival kit**: spec, steering, two hooks and a `reviver` custom agent, as a downloadable zip. Open the dead repository with it in Kiro and Kiro runs the tasks in order.

No LLM makes a decision inside the app. The same evidence always produces the same certificate.

## Built with Kiro

Kiro was the main builder. The story, with commit links, is in [docs/how-we-used-kiro.md](docs/how-we-used-kiro.md).

| Kiro feature | Where in this repo | What it did |
|---|---|---|
| **Specs** (6) | [`autopsy-core`](.kiro/specs/autopsy-core/) · [`revival-kit`](.kiro/specs/revival-kit/) · [`resurrections`](.kiro/specs/resurrections/) · [`landing-v2`](.kiro/specs/landing-v2/) · [`try-revived`](.kiro/specs/try-revived/) · [`seance-power`](.kiro/specs/seance-power/). Each has `requirements.md`, `design.md`, `tasks.md`. | Defined the engine, the kit generator, the before/after section, the landing rewrite, the live "try the revived library" panel and the Power. Code was written task by task from them. |
| **Steering** (6 files) | [`product.md`](.kiro/steering/product.md), [`structure.md`](.kiro/steering/structure.md), [`tech.md`](.kiro/steering/tech.md): always included. [`testing.md`](.kiro/steering/testing.md): when files match `**/*.test.ts`, `**/*.test.tsx`, `src/core/**` or `src/sources/**`. [`data-sources.md`](.kiro/steering/data-sources.md): when files match `src/sources/**`, `api/**` or `scripts/**`. [`design-system.md`](.kiro/steering/design-system.md): when files match `src/web/**`. | Kept vocabulary, architecture rules, the testing policy and visual rules the same across sessions. |
| **Hooks** (4) | [`related-tests-on-save.json`](.kiro/hooks/related-tests-on-save.json): `PostFileSave` on `src/**/*.ts(x)`. [`fixture-regression.json`](.kiro/hooks/fixture-regression.json): `PostFileSave` on `src/core/**`. [`gate-after-each-task.json`](.kiro/hooks/gate-after-each-task.json): `PostTaskExec`. [`structure-steering-sync.json`](.kiro/hooks/structure-steering-sync.json): `Stop`, runs an agent prompt. | Run related tests on save, compare output with fixtures when the core changes, gate every spec task on typecheck and tests, keep `structure.md` current. |
| **Hooks in every generated kit** (2) | Example: [`fixtures/kits/shannonmoeller__handlebars-layouts/.kiro/hooks/`](fixtures/kits/shannonmoeller__handlebars-layouts/.kiro/hooks/) | A `PostFileSave` hook and a `PostTaskExec` hook that run the dead repository's tests and never an install. |
| **Custom agent** | [`.kiro/agents/coroner.json`](.kiro/agents/coroner.json) | Works on Séance itself: spec first, then code, testing policy enforced, shell limited to test, lint, build and fixture commands, `.env` denied, no push. Each kit ships its own [`reviver`](fixtures/kits/shannonmoeller__handlebars-layouts/.kiro/agents/reviver.json) agent. |
| **Property-based testing** | 19 `*.property.test.ts` files (for example [`era.property.test.ts`](src/core/era.property.test.ts), [`build-kit.property.test.ts`](src/core/kit/build-kit.property.test.ts)) cover 41 correctness properties listed in the design docs: 14 in autopsy-core, 22 in revival-kit, 5 in resurrections. | Policy in [`testing.md`](.kiro/steering/testing.md): fast-check, at least 200 runs, a comment naming the property and requirement. The tests found real bugs, described in [the Kiro doc](docs/how-we-used-kiro.md). |
| **Kiro CLI, headless** | Commit bodies state "Implemented by Kiro (kiro-cli headless)", for example [`0b0d2e0`](https://github.com/atabak-eghbal/kiroween-2026/commit/0b0d2e0), [`79e6bb0`](https://github.com/atabak-eghbal/kiroween-2026/commit/79e6bb0), [`5e1b067`](https://github.com/atabak-eghbal/kiroween-2026/commit/5e1b067), [`03d4a58`](https://github.com/atabak-eghbal/kiroween-2026/commit/03d4a58), [`f5b7400`](https://github.com/atabak-eghbal/kiroween-2026/commit/f5b7400). | Implemented the specs task by task and revived handlebars-layouts from a generated kit. |
| **Kiro IDE spec review** | [`bb5dde7`](https://github.com/atabak-eghbal/kiroween-2026/commit/bb5dde7) | Refined the autopsy-core requirements: severities per finding kind, a 40 s collection budget with partial results, new error cases. The IDE also served to verify hook trigger names. |

### Use Séance from Kiro (Power)

Séance is also a Kiro Power with a read-only MCP server: `seance_autopsy` (verdict, score, top causes with evidence links) and `seance_revival_kit` (returns the kit files and writes nothing). It uses the public API, so it needs no token. The server's source is [`mcp/`](mcp/); `powers/seance/server/seance-mcp.mjs` is a generated esbuild bundle of it (`npm run build:mcp`), committed only so the Power installs without a build step.

1. In Kiro, open Powers, choose Add Custom Power, then import from this GitHub repository (folder `powers/seance`) or from a local clone.
2. Ask: "Use Séance: why does this old repo fail?" or "revive this repo".

The server needs Node 24 or newer. If Kiro does not resolve the relative path in `mcp.json`, add the server to your own `.kiro/settings/mcp.json` with the absolute path of `powers/seance/server/seance-mcp.mjs`. Rebuild the bundle with `npm run build:mcp`. A recorded run is in [docs/power-demo.md](docs/power-demo.md).

## Quickstart

Requires Node.js 24 or later.

```bash
npm install
npm run dev                    # UI only: the recorded autopsies work; live lookups need the API (see below)
npm test                       # unit and property tests, no network
npm run fixtures:check         # diagnose and buildKit output against recorded fixtures
npm run record -- owner/repo   # record a new evidence snapshot
```

For live lookups, the badge and the kit download on your machine, run the app with its Vercel functions: `npx vercel dev` (the deployed app at https://kiroween-2026-five.vercel.app needs no setup).

`npm run record` needs a `GITHUB_TOKEN` in a local `.env` file, a fine-grained read-only token for public repositories. See [`.env.example`](.env.example). `.env` is git-ignored.

## Honest limitations

- npm repositories only. Other ecosystems, private repositories and accounts are out of scope.
- The revivability score is a heuristic. It is not calibrated against real revival effort.
- One public resurrection so far (handlebars-layouts).
- Without a lockfile, dependency versions are estimated from publish dates. The report says so.
- If a lockfile exists but cannot be parsed, versions are estimated as if there were none, and the certificate does not mark that section as unknown.
- The generated kit's hooks were checked in Kiro CLI. The check in the Kiro IDE (hooks listed and firing, spec tasks in order) is still pending; see task 11 in [`revival-kit/tasks.md`](.kiro/specs/revival-kit/tasks.md).

## Repo map

```
.kiro/        specs, steering, hooks, custom agent
api/          Vercel Functions: autopsy, badge, health
src/core/     pure diagnosis engine and revival kit generator
src/sources/  evidence fetchers (GitHub, npm, OSV.dev, endoflife.date)
src/handlers/ HTTP handler logic
src/web/      React app: landing, death certificate, kit download
fixtures/     recorded evidence, expected autopsies and kits, resurrections
scripts/      record-evidence, fixtures-check
docs/         how-we-used-kiro.md
```

## License

[MIT](LICENSE). Licenses of the bundled open-source packages are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
