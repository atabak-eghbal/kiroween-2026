# Power demo: kiro-cli calling Séance

Recorded with `kiro-cli 3.7.1`, headless, in a temporary directory outside the repository that held only a copy of `fixtures/`. The Séance MCP server was the bundle `powers/seance/server/seance-mcp.mjs`, configured in the temporary workspace's `.kiro/settings/mcp.json` (the Power's `mcp.json` with an absolute path). Only the Séance MCP tools were trusted. The run called the public API live.

```
kiro-cli chat --no-interactive --trust-workspace --trust-tools=@seance \
  "Use Séance: what killed shannonmoeller/handlebars-layouts, and what should I run first?"
```

Output (unedited):

```
[tool] Running: @seance/seance_autopsy
[tool] status: Completed
**Verdict: Fossilized, revivability 0/100.** The last commit was 2018-01-20, about 3,234 days ago. The repo isn't archived (366 stars, MIT license).

**What killed it**
1. **babel-eslint@4.1.8 is deprecated, and so is its latest version.** It was replaced by `@babel/eslint-parser`.
2. **handlebars@3.0.3 has 10 known vulnerabilities.** Several are critical, including remote code execution and prototype pollution (for example GHSA-f2jv-r9rf-7988 and GHSA-w457-6q6x-cgp9). The current release is 4.7.10.
3. **consolidate@0.13.1 is deprecated.** The maintainers say to move to 1.x.

Smaller problems:
- The build tooling is far behind: gulp 3 vs 5, browserify 10 vs 17, gulp-mocha 2 vs 10, and expect 1 vs 30.
- CI runs only on Travis, which shut down in 2021.
- There is no lockfile.
- `engines.node` is `>= 0.10`.

**Caveat:** every dependency Séance flagged is a devDependency. The score reflects a rotted build and test toolchain. It doesn't show that the library is broken at runtime. Also, the versions analyzed were estimated from the semver ranges, not read from a lockfile.

**What to run first:** the autopsy doesn't name a command, so this is my suggestion. Before touching any dependencies, find out whether the existing tests still pass on a modern Node:

```
git clone https://github.com/shannonmoeller/handlebars-layouts && cd handlebars-layouts
npm install --ignore-scripts
npm test
```

If the toolchain fails to install or run, the next step is to bump `handlebars` to `^4.7.10`, replace `babel-eslint` with `@babel/eslint-parser`, and upgrade `consolidate` to 1.x. After that, replace Travis with GitHub Actions. I can also generate Séance's revival kit, which is a `.kiro/` folder with a spec, hooks and steering. It only returns file contents, and I'd ask where to save them before writing anything.
```
