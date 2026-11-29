import { describe, expect, it } from 'vitest';
import { diagnose } from '../core/diagnose.js';
import { collect, COLLECTION_BUDGET_MS, MESSAGES } from './collect.js';
import { fakeFetch, jsonResponse, replayFetch } from './http-fixture.js';
import { evidenceFixture, httpFixture } from './test-fixtures.js';

const q = { owner: 'kriskowal', repo: 'q' };
const recorded = httpFixture('kriskowal__q');
const NOW = new Date(recorded.recordedAt);
const b64 = (text: string): string => btoa(text);


describe('collect on the recorded kriskowal/q autopsy', () => {
  it('rebuilds exactly the committed evidence snapshot', async () => {
    const http = replayFetch(recorded.exchanges);
    const result = await collect(q, { fetch: http.fetch, now: NOW });
    expect(result).toEqual({ ok: true, value: evidenceFixture('kriskowal__q') });
  });

  it('sends the token to api.github.com only', async () => {
    const http = replayFetch(recorded.exchanges);
    await collect(q, { fetch: http.fetch, now: NOW, token: 'test-token' });
    const withAuth = http.calls.filter((c) => c.headers.Authorization !== undefined);
    expect(withAuth.length).toBeGreaterThan(0);
    expect(withAuth.every((c) => new URL(c.url).host === 'api.github.com')).toBe(true);
    expect(http.calls.every((c) => c.headers['User-Agent'] === 'seance-autopsy')).toBe(true);
  });

  it('asks OSV only about era-resolved versions, and the diagnosis matches the stored expectation', async () => {
    const http = replayFetch(recorded.exchanges);
    const result = await collect(q, { fetch: http.fetch, now: NOW });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const batch = http.calls.find((c) => c.url.endsWith('/v1/querybatch'));
    const asked = (batch?.body as { queries: { package: { name: string }; version: string }[] }).queries.map((x) => `${x.package.name}@${x.version}`);
    expect(asked).toContain('grunt@0.4.5');
    expect(asked).toEqual([...asked].sort());
    expect(diagnose(result.value, NOW).verdict).toBe('Long dead');
  });
});

describe('collect partial results (Requirement 2.8)', () => {
  const failing = (prefix: string, response: () => Response | Promise<Response> = () => jsonResponse({}, 500)) => {
    const base = replayFetch(recorded.exchanges);
    return fakeFetch((call) => (call.url.startsWith(prefix) ? response() : base.fetch(call.url, { method: call.method, headers: call.headers, ...(call.body === undefined ? {} : { body: JSON.stringify(call.body) }) })));
  };

  it('marks one failing npm package unknown and keeps the rest', async () => {
    const result = await collect(q, { fetch: failing('https://registry.npmjs.org/grunt-cli').fetch, now: NOW });
    expect(result.ok && result.value.packages['grunt-cli']).toEqual({ unknown: true });
    expect(result.ok && 'versions' in (result.value.packages.grunt ?? {})).toBe(true);
    const evidence = evidenceFixture('kriskowal__q');
    expect(result.ok && result.value.nodeCycles).toEqual(evidence.nodeCycles);
    // The OSV batch for the remaining packages was never recorded, so vulns are unknown here as well.
    expect(result.ok && diagnose(result.value, NOW).unknownSections).toContain('packages');
  });

  it('marks vulnerabilities unknown when OSV.dev fails', async () => {
    const result = await collect(q, { fetch: failing('https://api.osv.dev').fetch, now: NOW });
    expect(result.ok && result.value.vulns).toEqual({ unknown: true });
    expect(result.ok && diagnose(result.value, NOW).unknownSections).toEqual(['vulns']);
  });

  it('marks node cycles unknown when endoflife.date fails', async () => {
    const result = await collect(q, { fetch: failing('https://endoflife.date').fetch, now: NOW });
    expect(result.ok && result.value.nodeCycles).toEqual({ unknown: true });
    expect(result.ok && diagnose(result.value, NOW).unknownSections).toEqual(['nodeCycles']);
  });

  it('keeps a missing package (404) distinct from an unknown one', async () => {
    const result = await collect(q, { fetch: failing('https://registry.npmjs.org/opener', () => jsonResponse({}, 404)).fetch, now: NOW });
    expect(result.ok && result.value.packages.opener).toEqual({ missing: true });
  });

  it('returns what it has when the collection budget runs out, and never waits for hung requests', async () => {
    const hang = new Promise<Response>(() => undefined);
    const http = failing('https://registry.npmjs.org/', () => hang as unknown as Response);
    const started = Date.now();
    const result = await collect(q, { fetch: http.fetch, now: NOW, budgetMs: 60 });
    expect(Date.now() - started).toBeLessThan(2000);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(Object.values(result.value.packages).every((p) => 'unknown' in p)).toBe(true);
    expect(diagnose(result.value, NOW).unknownSections).toContain('packages');
  });

  it('has a 40 second default budget', () => {
    expect(COLLECTION_BUDGET_MS).toBe(40_000);
  });
});

describe('collect limits', () => {
  /** A repository whose package.json declares the given dependency maps; every registry package exists. */
  function repoWith(pkg: object) {
    let inFlight = 0;
    let peak = 0;
    const http = fakeFetch(async (call) => {
      const { pathname } = new URL(call.url);
      if (call.url.startsWith('https://api.github.com')) {
        if (pathname === '/repos/octo/lib') return jsonResponse({ name: 'lib', owner: { login: 'octo' }, default_branch: 'main', archived: false, stargazers_count: 1, forks_count: 0, open_issues_count: 0, license: null, html_url: 'https://github.com/octo/lib' });
        if (pathname.endsWith('/commits')) return jsonResponse([{ sha: 'abc', html_url: 'https://github.com/octo/lib/commit/abc', commit: { committer: { date: '2020-01-01T00:00:00Z' } } }]);
        if (pathname.includes('/git/trees/')) return jsonResponse({ tree: [], truncated: false });
        if (pathname.endsWith('/contents/package.json')) return jsonResponse({ type: 'file', encoding: 'base64', content: b64(JSON.stringify(pkg)) });
      }
      if (call.url.startsWith('https://registry.npmjs.org/')) {
        inFlight++;
        peak = Math.max(peak, inFlight);
        await new Promise((r) => setTimeout(r, 3));
        inFlight--;
        return jsonResponse({ 'dist-tags': { latest: '1.0.0' }, versions: { '1.0.0': {} }, time: { '1.0.0': '2019-01-01T00:00:00.000Z' } });
      }
      if (call.url.endsWith('/v1/querybatch')) return jsonResponse({ results: (call.body as { queries: unknown[] }).queries.map(() => ({})) });
      if (call.url.startsWith('https://endoflife.date')) return jsonResponse({ result: { releases: [] } });
      return jsonResponse({}, 404);
    });
    return { http, peak: () => peak };
  }
  const deps = (n: number, prefix: string) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${prefix}${String(i).padStart(3, '0')}`, '^1.0.0']));

  it('fetches at most 150 dependencies, production first, with at most 8 requests in flight', async () => {
    const { http, peak } = repoWith({ dependencies: deps(100, 'prod-'), devDependencies: deps(100, 'dev-') });
    const result = await collect({ owner: 'octo', repo: 'lib' }, { fetch: http.fetch, now: NOW });
    expect(result.ok).toBe(true);
    const registry = http.calls.filter((c) => c.url.startsWith('https://registry.npmjs.org/')).map((c) => c.url.split('/').pop() as string);
    expect(registry).toHaveLength(150);
    expect(registry.filter((n) => n.startsWith('prod-'))).toHaveLength(100);
    expect(registry.filter((n) => n.startsWith('dev-'))).toHaveLength(50);
    expect(peak()).toBeLessThanOrEqual(8);
    expect(peak()).toBe(8);
  });

  it('does not fetch non-registry specifiers, and fetches aliases by their target name', async () => {
    const { http } = repoWith({ dependencies: { a: 'git+https://github.com/x/a.git', b: 'file:../b', c: 'workspace:*', d: 'npm:real-d@^1.0.0', e: '^1.0.0' } });
    const result = await collect({ owner: 'octo', repo: 'lib' }, { fetch: http.fetch, now: NOW });
    expect(result.ok && Object.keys(result.value.packages).sort()).toEqual(['e', 'real-d']);
    const registry = http.calls.filter((c) => c.url.startsWith('https://registry.npmjs.org/')).map((c) => c.url.split('/').pop());
    expect(registry.sort()).toEqual(['e', 'real-d']);
  });

  it('skips OSV entirely when nothing resolved', async () => {
    const { http } = repoWith({ dependencies: {} });
    const result = await collect({ owner: 'octo', repo: 'lib' }, { fetch: http.fetch, now: NOW });
    expect(result.ok && result.value.vulns).toEqual({});
    expect(http.calls.some((c) => c.url.includes('osv.dev'))).toBe(false);
  });
});

describe('collect GitHub failures', () => {
  const githubDown = (response: () => Response) => ({ fetch: fakeFetch(response).fetch, now: NOW });

  it('maps each GitHub failure to its code, status and plain message', async () => {
    expect(await collect(q, githubDown(() => jsonResponse({}, 404)))).toEqual({ ok: false, error: { code: 'not_found', status: 404, message: MESSAGES.not_found(q) } });
    expect(await collect(q, githubDown(() => jsonResponse({}, 500)))).toEqual({ ok: false, error: { code: 'github_unavailable', status: 503, message: MESSAGES.github_unavailable } });
    const limited = jsonResponse({}, 403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(NOW.getTime() / 1000 + 300) });
    expect(await collect(q, githubDown(() => limited))).toMatchObject({ ok: false, error: { code: 'rate_limited', status: 503, message: 'GitHub rate limit reached. Try again in about 5 minutes.' } });
  });

  it('turns a GitHub timeout into github_unavailable', async () => {
    const hang = fakeFetch(() => new Promise<Response>(() => undefined));
    const result = await collect(q, { fetch: hang.fetch, now: NOW, budgetMs: 30 });
    expect(result).toMatchObject({ ok: false, error: { code: 'github_unavailable', status: 503 } });
  });

  it('uses the exact messages from the requirements', () => {
    expect(MESSAGES.not_found(q)).toBe('The GitHub repository “kriskowal/q” is private or does not exist.');
    expect(MESSAGES.no_package_json).toBe('Séance examines npm (JavaScript) projects; this repository has no package.json at its root.');
    expect(MESSAGES.invalid_package_json).toBe('package.json at the repository root is not valid JSON.');
    expect(MESSAGES.github_unavailable).toBe('GitHub did not respond. Try again in a minute.');
    expect(MESSAGES.no_commits).toBe('This repository has no commits, so there is no time of death.');
  });
});
