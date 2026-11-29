# Design: seance-power

## Format used
Agent Plugins, as in the current Kiro documentation ("Create powers"): `plugin.json` (name, version, description, author, keywords), `mcp.json` (`mcpServers`, stdio) and `skills/<name>/SKILL.md`. The older `POWER.md` format is not used.

## Layout
```
mcp/
  tools.ts      Pure-ish tool handlers: (args, deps{fetch, baseUrl, timeoutMs}) -> ToolResult. No I/O except the injected fetch.
  summary.ts    Plain-text summary of an Autopsy.
  server.ts     stdio entry: McpServer from @modelcontextprotocol/sdk, registers the two tools.
powers/seance/
  plugin.json, mcp.json, skills/seance/SKILL.md
  server/seance-mcp.mjs   esbuild bundle of mcp/server.ts (npm run build:mcp)
```
The server imports `src/core/project-input.ts`, `src/core/types.ts` and `src/core/kit/*` unchanged.

## Flow
`repo` -> `parseProjectInput` -> GET `${base}/api/autopsy?repo=` (AbortSignal.timeout) -> `AutopsySchema` -> summary (autopsy tool) or `buildKit` -> path check -> files (kit tool). Errors are values (`{ ok: false, message }`) turned into `isError` results; nothing throws across the module boundary.

## Safety
Text from the registry and repository (finding titles, deprecation messages) is untrusted. The summary collapses whitespace and truncates each title to 200 characters. The skill tells the agent to treat it as data.

## Correctness properties
- Property 1 (validates 2.3): for any autopsy, every path returned by `seance_revival_kit` satisfies `isSafeKitPath` and is inside `.kiro/`.
- Property 2 (validates 1.2, 1.3): for any input the classifier rejects, the handler makes no fetch call and returns an error result.
- Property 3 (validates 2.1): the kit tool's files equal `buildKit(autopsy)` for the same autopsy (deterministic).
- Property 4 (validates 1.6): the summary names the verdict and score and lists at most three findings, in the autopsy's order.

## Error table
| Case | Message |
|---|---|
| Rejected input | The classifier's sentence |
| Network failure or timeout | Séance could not reach the autopsy service. Try again in a minute. |
| API error body | The API's plain message |
| Invalid body | The answer from the autopsy service could not be read. |
