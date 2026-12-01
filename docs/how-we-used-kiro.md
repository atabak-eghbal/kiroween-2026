# How we used Kiro

Séance was built with Kiro, and it also produces Kiro input: the revival kit it generates is a `.kiro/` folder. This note describes the development process. Commit links point to this repository.

## Specs first

Every feature started as a spec in [`.kiro/specs/`](../.kiro/specs/): `requirements.md` (EARS), `design.md` with numbered correctness properties, and `tasks.md`. The first spec, [`autopsy-core`](../.kiro/specs/autopsy-core/), was drafted from a product brief and committed with the steering files in [`445f207`](https://github.com/atabak-eghbal/kiroween-2026/commit/445f207). We then opened it in the Kiro IDE and used its requirements review. The review pinned down severities per finding kind, a 40 s collection budget with partial results, truncated-tree handling and new error cases ([`bb5dde7`](https://github.com/atabak-eghbal/kiroween-2026/commit/bb5dde7)). The [`revival-kit`](../.kiro/specs/revival-kit/) spec was drafted by Kiro from a brief ([`ff1b76f`](https://github.com/atabak-eghbal/kiroween-2026/commit/ff1b76f)). [`resurrections`](../.kiro/specs/resurrections/) and [`landing-v2`](../.kiro/specs/landing-v2/) were written and implemented by Kiro ([`854849a`](https://github.com/atabak-eghbal/kiroween-2026/commit/854849a), [`4e2f2f3`](https://github.com/atabak-eghbal/kiroween-2026/commit/4e2f2f3)).

Implementation then went task by task. Kiro CLI ran headless, one spec task or a few at a time, and stopped at each checkpoint: scaffold ([`ec98754`](https://github.com/atabak-eghbal/kiroween-2026/commit/ec98754)), era logic ([`0b0d2e0`](https://github.com/atabak-eghbal/kiroween-2026/commit/0b0d2e0)), detectors and score ([`79e6bb0`](https://github.com/atabak-eghbal/kiroween-2026/commit/79e6bb0)), sources and UI ([`5e1b067`](https://github.com/atabak-eghbal/kiroween-2026/commit/5e1b067)), kit generator ([`03d4a58`](https://github.com/atabak-eghbal/kiroween-2026/commit/03d4a58)), download and badge ([`f5b7400`](https://github.com/atabak-eghbal/kiroween-2026/commit/f5b7400)). When code and spec disagreed, the spec changed first. For example, the Node 0.x end-of-life rule in `f5b7400` updated the spec, the design and the expected fixtures together. The custom agent [`coroner`](../.kiro/agents/coroner.json) encodes that rule: spec, then code, then tick the tasks.

## Steering as memory

Six files in [`.kiro/steering/`](../.kiro/steering/) carry what a fresh session would otherwise forget. `product.md`, `structure.md` and `tech.md` are always included: vocabulary, folder layout, architecture rules. `testing.md`, `data-sources.md` and `design-system.md` load only when matching files are open. The steering paid off in small ways. After Vercel crashed `/api/health` because compiled `api/` code kept `.ts` import specifiers ([`de686b8`](https://github.com/atabak-eghbal/kiroween-2026/commit/de686b8)), the `.js`-extension rule went into `tech.md` and no later session repeated it.

## Hooks

The project has four hooks in [`.kiro/hooks/`](../.kiro/hooks/): related tests on save, fixture regression when `src/core/` changes, a typecheck and test gate after each spec task, and an agent hook on `Stop` that keeps `structure.md` current. The kit generator emits two more into every dead repository: a test run after a file save and after each task. Both run tests only and never an install, a rule added after a safety review ([`b945277`](https://github.com/atabak-eghbal/kiroween-2026/commit/b945277)).

The Kiro documentation names the task trigger `PostTaskExecution`. The installed IDE (1.5.49) accepts `PostTaskExec`, as its trigger list shows. We read the trigger names from the installed IDE rather than the docs and corrected the hook files and the generator ([`03d4a58`](https://github.com/atabak-eghbal/kiroween-2026/commit/03d4a58)). Kiro CLI 3.7.1 then loaded a generated kit's hooks and ran install and tests after a file write. The same check in the IDE is still open (task 11 in [`revival-kit/tasks.md`](../.kiro/specs/revival-kit/tasks.md)).

## Property-based testing

The design docs list 41 correctness properties (14 in autopsy-core, 22 in revival-kit, 5 in resurrections). Each is a fast-check test in one of 19 `*.property.test.ts` files, with a comment naming the property and requirement. Two bugs and one new property:

- **Prerelease artefact.** Properties 3 and 4 of autopsy-core (era resolution, prerelease exclusion) shrank to a case where semver desugars `6.x` and `^6.0.0` to `<7.0.0-0`. Our first check read that as a request for prereleases. The shrunk case is kept as a regression test ([`0b0d2e0`](https://github.com/atabak-eghbal/kiroween-2026/commit/0b0d2e0)).
- **Repo-ref generator.** Property 2 shrank `' 0/a'`. The parser trims by design, so the test generator was wrong, not the parser. The input is now a named regression test ([`e284b16`](https://github.com/atabak-eghbal/kiroween-2026/commit/e284b16)).
- **Baseline task.** A new kit property, "the baseline task is always first", came directly from the resurrection below.

## The resurrection

We pointed the kit at [`shannonmoeller/handlebars-layouts`](https://github.com/shannonmoeller/handlebars-layouts): last commit 2018, Séance score 0, Fossilized, and `npm test` crashing on Node 24 with `ReferenceError: primordials is not defined`. Kiro CLI, headless, followed the kit. The first attempt stalled at task 1. The kit's policy demanded passing tests after every task and one major upgrade per task, but the suite could not run until the whole gulp 3 toolchain was replaced.

We changed the spec, not the run. Every revival spec now begins with "Get the patient breathing: establish a green baseline", and the strict rules apply after it. The properties and expected kits changed with it ([`e284b16`](https://github.com/atabak-eghbal/kiroween-2026/commit/e284b16)). The second attempt completed 22 tasks in 22 commits. A clean install and 17 of 17 tests pass on Node 24, and the CI run is green. The facts are in [`fixtures/resurrections/`](../fixtures/resurrections/shannonmoeller__handlebars-layouts.json) and shown on the landing page ([`854849a`](https://github.com/atabak-eghbal/kiroween-2026/commit/854849a)). The revived repository is [here](https://github.com/atabak-eghbal/handlebars-layouts).

## The Séance Power

Séance ships as a Kiro Power ([`powers/seance/`](../powers/seance/), spec [`seance-power`](../.kiro/specs/seance-power/)). It uses the Agent Plugins format and bundles a read-only MCP server ([`mcp/`](../mcp/)) with two tools, `seance_autopsy` and `seance_revival_kit`. The kit tool returns files and writes nothing. A headless kiro-cli run that called the tool is in [power-demo.md](power-demo.md).
