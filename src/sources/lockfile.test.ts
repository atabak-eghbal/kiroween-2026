import { describe, expect, it } from 'vitest';
import { diagnose } from '../core/diagnose.js';
import { collect } from './collect.js';
import { fakeFetch, jsonResponse } from './http-fixture.js';
import { httpFixture } from './test-fixtures.js';

const snippet = httpFixture('bower__bower-yarn-lock');
const lockBody = snippet.exchanges[0]?.response.body;
const NOW = new Date('2026-06-01T00:00:00.000Z');
const b64 = (text: string): string => btoa(text);

const pkg = { name: 'bower', scripts: { test: 'grunt test' }, dependencies: { handlebars: '^4.5.3' } };
const packument = {
  'dist-tags': { latest: '4.7.8' },
  versions: { '4.5.3': {}, '4.7.8': {} },
  time: { '4.5.3': '2019-12-05T00:00:00.000Z', '4.7.8': '2023-07-20T00:00:00.000Z' },
};

type Options = { lock?: 'yarn' | 'npm' | 'none' | 'fails' | 'garbage'; paths?: string[] };

/** A bower/bower-like repository: handlebars ^4.5.3, yarn.lock pinning 4.5.3 (a recorded snippet), 4.7.8 on the registry. */
function bower({ lock = 'yarn', paths }: Options = {}) {
  const tree = paths ?? (lock === 'yarn' || lock === 'fails' || lock === 'garbage' ? ['package.json', 'yarn.lock'] : lock === 'npm' ? ['package.json', 'package-lock.json'] : ['package.json']);
  const osvQueries: { package: { name: string }; version: string }[] = [];
  const http = fakeFetch((call) => {
    const { pathname } = new URL(call.url);
    if (call.url.startsWith('https://api.github.com')) {
      if (pathname === '/repos/bower/bower') return jsonResponse({ name: 'bower', owner: { login: 'bower' }, default_branch: 'master', archived: false, stargazers_count: 1, forks_count: 0, open_issues_count: 0, license: null, html_url: 'https://github.com/bower/bower' });
      if (pathname.endsWith('/commits')) return jsonResponse([{ sha: 'abcdef1234567', html_url: 'https://github.com/bower/bower/commit/abcdef1234567', commit: { committer: { date: '2024-01-01T00:00:00Z' } } }]);
      if (pathname.includes('/git/trees/')) return jsonResponse({ tree: tree.map((path) => ({ path, type: 'blob' })), truncated: false });
      if (pathname.endsWith('/contents/package.json')) return jsonResponse({ type: 'file', encoding: 'base64', content: b64(JSON.stringify(pkg)) });
      if (pathname.endsWith('/contents/yarn.lock')) {
        if (lock === 'fails') return jsonResponse({}, 500);
        if (lock === 'garbage') return jsonResponse({ type: 'file', encoding: 'base64', content: b64('__metadata:\n  version: 6\n') });
        return jsonResponse(lockBody);
      }
      if (pathname.endsWith('/contents/package-lock.json')) {
        const body = { lockfileVersion: 3, packages: { '': {}, 'node_modules/handlebars': { version: '4.5.3' } } };
        return jsonResponse({ type: 'file', encoding: 'base64', content: b64(JSON.stringify(body)) });
      }
      return jsonResponse({}, 404);
    }
    if (call.url.startsWith('https://registry.npmjs.org/')) return jsonResponse(packument);
    if (call.url.endsWith('/v1/querybatch')) {
      const { queries } = call.body as { queries: typeof osvQueries };
      osvQueries.push(...queries);
      return jsonResponse({ results: queries.map((q) => (q.version === '4.5.3' ? { vulns: [{ id: 'GHSA-2cpx-427x-q2c6' }] } : {})) });
    }
    if (call.url.includes('/v1/vulns/')) return jsonResponse({ id: 'GHSA-2cpx-427x-q2c6', summary: 'Prototype pollution in handlebars', database_specific: { severity: 'CRITICAL' } });
    if (call.url.startsWith('https://endoflife.date')) return jsonResponse({ result: { releases: [] } });
    return jsonResponse({}, 404);
  });
  return { http, osvQueries };
}

const run = async (options?: Options) => {
  const { http, osvQueries } = bower(options);
  const result = await collect({ owner: 'bower', repo: 'bower' }, { fetch: http.fetch, now: NOW });
  if (!result.ok) throw new Error('collect failed');
  return { evidence: result.value, osvQueries, http };
};

describe('lockfile-pinned versions (bower/bower, handlebars 4.5.3)', () => {
  it('scans the version yarn.lock pins, not the newest one the range allows', async () => {
    const { evidence, osvQueries } = await run();
    expect(evidence.lockfile).toEqual({ file: 'yarn.lock', versions: { handlebars: '4.5.3' } });
    expect(osvQueries).toEqual([{ package: { name: 'handlebars', ecosystem: 'npm' }, version: '4.5.3' }]);

    const autopsy = diagnose(evidence, NOW);
    expect(autopsy.dependencies[0]).toMatchObject({ name: 'handlebars', version: '4.5.3', versionSource: 'locked' });
    const finding = autopsy.findings.find((f) => f.kind === 'vulnerable-dependency');
    expect(finding?.title).toContain('handlebars@4.5.3');
    expect(finding?.evidence.at(-1)).toMatchObject({ label: 'Version analyzed', value: '4.5.3 (locked in yarn.lock)' });
  });

  it('falls back to the estimate (4.7.8) without a lockfile, and says so', async () => {
    const { evidence, osvQueries } = await run({ lock: 'none' });
    expect(evidence.lockfile).toBeUndefined();
    expect(osvQueries).toEqual([{ package: { name: 'handlebars', ecosystem: 'npm' }, version: '4.7.8' }]);
    expect(diagnose(evidence, NOW).dependencies[0]).toMatchObject({ version: '4.7.8', versionSource: 'estimated' });
  });

  it('reads package-lock.json for an npm repository', async () => {
    const { evidence } = await run({ lock: 'npm' });
    expect(evidence.lockfile).toEqual({ file: 'package-lock.json', versions: { handlebars: '4.5.3' } });
  });

  it('marks the lockfile unknown, and still returns the autopsy, when it cannot be read or is unsupported', async () => {
    for (const lock of ['fails', 'garbage'] as const) {
      const { evidence } = await run({ lock });
      expect(evidence.lockfile).toEqual({ unknown: true });
      expect(diagnose(evidence, NOW).dependencies[0]).toMatchObject({ version: '4.7.8', versionSource: 'estimated' });
    }
  });

  it('does not request a lockfile for pnpm repositories', async () => {
    const { evidence, http } = await run({ paths: ['package.json', 'pnpm-lock.yaml'] });
    expect(evidence.lockfile).toBeUndefined();
    expect(http.calls.some((c) => c.url.includes('/contents/yarn.lock') || c.url.includes('/contents/package-lock.json'))).toBe(false);
  });
});
