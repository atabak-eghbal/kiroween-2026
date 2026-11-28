import { describe, expect, it } from 'vitest';
import { renderBadge, unknownBadge } from '../core/badge.js';
import { diagnose } from '../core/diagnose.js';
import { fakeFetch, jsonResponse, replayFetch } from '../sources/http-fixture.js';
import type { Call, FakeHttp } from '../sources/http-fixture.js';
import { evidenceFixture, httpFixture } from '../sources/test-fixtures.js';
import { CACHE_CONTROL } from './autopsy.js';
import { ERROR_CACHE_CONTROL, handleBadge } from './badge.js';

const recorded = httpFixture('kriskowal__q');
const NOW = new Date(recorded.recordedAt);
const get = (repo?: string) => new Request(`https://seance.test/api/badge${repo === undefined ? '' : `?repo=${encodeURIComponent(repo)}`}`);

/** A small healthy repository; `override` answers first. Everything not handled is a 404. */
function world(override: (call: Call) => Response | undefined = () => undefined): FakeHttp {
  return fakeFetch((call) => {
    const custom = override(call);
    if (custom !== undefined) return custom;
    const { pathname } = new URL(call.url);
    if (call.url.startsWith('https://api.github.com')) {
      if (pathname === '/repos/octo/lib') return jsonResponse({ name: 'lib', owner: { login: 'octo' }, default_branch: 'main', archived: false, stargazers_count: 1, forks_count: 0, open_issues_count: 0, license: null, html_url: 'https://github.com/octo/lib' });
      if (pathname.endsWith('/commits')) return jsonResponse([{ sha: 'abc', html_url: 'https://github.com/octo/lib/commit/abc', commit: { committer: { date: '2020-01-01T00:00:00Z' } } }]);
      if (pathname.includes('/git/trees/')) return jsonResponse({ tree: [{ path: 'package.json', type: 'blob' }], truncated: false });
      if (pathname.endsWith('/contents/package.json')) return jsonResponse({ type: 'file', encoding: 'base64', content: btoa(JSON.stringify({ name: 'lib', scripts: { test: 'jest' }, dependencies: { dep: '^1.0.0' } })) });
    }
    if (call.url === 'https://registry.npmjs.org/dep') return jsonResponse({ 'dist-tags': { latest: '1.0.0' }, versions: { '1.0.0': {} }, time: { '1.0.0': '2019-01-01T00:00:00.000Z' } });
    if (call.url.endsWith('/v1/querybatch')) return jsonResponse({ results: [{}] });
    if (call.url.startsWith('https://endoflife.date')) return jsonResponse({ result: { releases: [{ name: '12', releaseDate: '2019-04-23', eolFrom: '2022-04-30' }] } });
    return jsonResponse({ message: 'Not Found' }, 404);
  });
}
const run = (http: FakeHttp, repo = 'octo/lib', extra = {}) => handleBadge(get(repo), { fetch: http.fetch, now: NOW, ...extra });

const expectGrey = async (response: Response, status: number, cacheControl: string) => {
  expect(response.status).toBe(status);
  expect(response.headers.get('content-type')).toContain('image/svg+xml');
  expect(response.headers.get('cache-control')).toBe(cacheControl);
  expect(await response.text()).toBe(unknownBadge());
};

describe('badge handler', () => {
  it('returns the recorded kriskowal/q badge: score and verdict from the autopsy, with the cache header', async () => {
    const response = await handleBadge(get('https://github.com/kriskowal/q'), { fetch: replayFetch(recorded.exchanges).fetch, now: NOW });
    const autopsy = diagnose(evidenceFixture('kriskowal__q'), NOW);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('image/svg+xml');
    expect(response.headers.get('cache-control')).toBe('public, s-maxage=86400, stale-while-revalidate=604800');
    expect(CACHE_CONTROL).toBe('public, s-maxage=86400, stale-while-revalidate=604800');
    const svg = await response.text();
    expect(svg).toBe(renderBadge(autopsy.score, autopsy.verdict));
    expect(svg).toContain(`revivability ${autopsy.score} · ${autopsy.verdict}`);
  });

  it('is identical for identical evidence and the same now', async () => {
    expect(await (await run(world())).text()).toBe(await (await run(world())).text());
  });

  it('invalid, missing or oversized repo: grey badge, 400, no-store, and no source is called', async () => {
    for (const request of [get(), get(''), get('not a repo'), get('https://gitlab.com/a/b'), get('x'.repeat(400))]) {
      const http = world();
      await expectGrey(await handleBadge(request, { fetch: http.fetch, now: NOW }), 400, 'no-store');
      expect(http.calls).toHaveLength(0);
    }
  });

  it('private or missing repository: grey badge with 404 and a short cache', async () => {
    await expectGrey(await run(world(), 'octo/ghost'), 404, ERROR_CACHE_CONTROL);
  });

  it('no package.json at the root: grey badge with 422', async () => {
    await expectGrey(await run(world((c) => (c.url.includes('/contents/package.json') ? jsonResponse({}, 404) : undefined))), 422, ERROR_CACHE_CONTROL);
  });

  it('GitHub failure and rate limit: grey badge with 503, never a 500', async () => {
    await expectGrey(await run(world((c) => (c.url.endsWith('/repos/octo/lib') ? jsonResponse({}, 500) : undefined))), 503, ERROR_CACHE_CONTROL);
    const limited = jsonResponse({ message: 'API rate limit exceeded' }, 403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(NOW.getTime() / 1000 + 600) });
    await expectGrey(await run(world(() => limited.clone())), 503, ERROR_CACHE_CONTROL);
  });

  it('partial autopsy (npm registry down): still a normal badge with the success cache', async () => {
    const response = await run(world((c) => (c.url.startsWith('https://registry.npmjs.org') ? jsonResponse({}, 500) : undefined)));
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe(CACHE_CONTROL);
    expect(await response.text()).toMatch(/revivability \d+ · /);
  });

  it('calls only the sources /api/autopsy uses and sends no token in a response', async () => {
    const http = world();
    const response = await run(http, 'octo/lib', { token: 'secret-token' });
    const hosts = new Set(http.calls.map((c) => new URL(c.url).host));
    expect([...hosts].sort()).toEqual(['api.github.com', 'api.osv.dev', 'endoflife.date', 'registry.npmjs.org'].filter((h) => hosts.has(h)));
    expect(await response.text()).not.toContain('secret-token');
  });

  it('answers 500 with the grey badge only for a bug on our side', async () => {
    await expectGrey(await handleBadge(get('octo/lib'), { fetch: world().fetch, now: 'not a date' as unknown as Date }), 500, 'no-store');
  });
});
