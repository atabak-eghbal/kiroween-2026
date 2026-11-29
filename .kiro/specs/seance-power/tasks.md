# Implementation plan: seance-power

- [x] 1. MCP server
  - [x] 1.1 `mcp/summary.ts` and `mcp/tools.ts` (handlers, zod, injected fetch). _Requirements: 1, 2, 3_
  - [x] 1.2 `mcp/server.ts` (stdio, two read-only tools); wire `mcp` into vitest, tsconfig.node, eslint. _Requirements: 1.1, 3_
- [x] 2. The Power
  - [x] 2.1 `plugin.json`, `mcp.json`, `skills/seance/SKILL.md`, bundle script `build:mcp` and the committed bundle. _Requirements: 4.1, 4.2, 4.3_
  - [x] 2.2 README install subsection, `docs/how-we-used-kiro.md`, `structure.md`. _Requirements: 4.4_
- [x] 3. Tests
  - [x] 3.1 Handler unit tests with a recorded autopsy. _Requirements: 5.1_
  - [x] 3.2 Property tests 1 to 4. _Requirements: 5.1_
  - [x] 3.3 stdio protocol smoke test against a fake API. _Requirements: 5.1_
- [x] 4. Evidence
  - [x] 4.1 Headless kiro-cli run, transcript in `docs/power-demo.md`. _Requirements: 5.2_
- [x] 5. Gates: typecheck, lint, test, fixtures:check, build.
