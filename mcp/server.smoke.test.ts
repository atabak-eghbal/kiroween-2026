import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const autopsy = readFileSync(new URL('../fixtures/expected/shannonmoeller__handlebars-layouts.json', import.meta.url), 'utf8');
const root = new URL('..', import.meta.url).pathname;
const bundle = `${root}powers/seance/server/seance-mcp.mjs`;

let base = '';
const requests: string[] = [];
const fake = createServer((request, response) => {
  requests.push(request.url ?? '');
  response.writeHead(200, { 'Content-Type': 'application/json' });
  response.end(autopsy);
});

beforeAll(async () => {
  await new Promise<void>((resolve) => fake.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(fake.address() as AddressInfo).port}`;
});
afterAll(() => {
  fake.close();
});

type Launch = { name: string; command: string; args: string[] };
const launches: Launch[] = [
  { name: 'source (tsx)', command: process.execPath, args: ['--import', 'tsx', `${root}mcp/server.ts`] },
  ...(existsSync(bundle) ? [{ name: 'Power bundle', command: process.execPath, args: [bundle] }] : []),
];

describe.each(launches)('MCP protocol over stdio: $name', ({ command, args }) => {
  it('initializes, lists exactly two read-only tools and answers a tools/call', async () => {
    const client = new Client({ name: 'smoke', version: '0.0.0' });
    const transport = new StdioClientTransport({ command, args, env: { PATH: process.env.PATH ?? '', SEANCE_API_BASE: base }, cwd: root });
    await client.connect(transport);
    try {
      expect(client.getServerVersion()?.name).toBe('seance');
      const { tools } = await client.listTools();
      expect(tools.map((t) => t.name).sort()).toEqual(['seance_autopsy', 'seance_revival_kit']);
      for (const tool of tools) expect(tool.annotations?.readOnlyHint).toBe(true);
      expect(tools.find((t) => t.name === 'seance_revival_kit')?.description).toMatch(/does NOT write files/);

      const call = await client.callTool({ name: 'seance_autopsy', arguments: { repo: 'shannonmoeller/handlebars-layouts' } });
      const content = call.content as { type: string; text: string }[];
      expect(call.isError).toBeFalsy();
      expect(content[0]?.text).toContain('Fossilized');
      expect(requests.at(-1)).toBe('/api/autopsy?repo=shannonmoeller%2Fhandlebars-layouts');

      const bad = await client.callTool({ name: 'seance_autopsy', arguments: { repo: '' } });
      expect(bad.isError).toBe(true);
    } finally {
      await client.close();
    }
  }, 30_000);
});
