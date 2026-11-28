import { describe, expect, it } from 'vitest';
import { AutopsySchema } from '../core/types.js';
import { ENGINE_VERSION } from '../core/version.js';
import { fakeFetch, jsonResponse, replayFetch } from '../sources/http-fixture.js';
import type { Call, FakeHttp } from '../sources/http-fixture.js';
import { evidenceFixture, httpFixture } from '../sources/test-fixtures.js';
import { CACHE_CONTROL, handleAutopsy } from './autopsy.js';

const recorded = httpFixture('kriskowal__q');
const NOW = new Date(recorded.recordedAt);
const b64 = (text: string): string => btoa(text);
const get = (repo?: string) => new Request(`https://seance.test/api/autopsy${repo === undefined ? '' : `?repo=${encodeURIComponent(repo)}`}`);

type ErrorBody = { error: { code: string; message: string } };
const errorOf = async (response: Response): Promise<ErrorBody['error']> => ((await response.json()) as ErrorBody).error;

/** A healthy small GitHub repository; `override` answers first by URL fragment. Everything else is healthy or 404. */
function world(override: (call: Call) => Response | undefined = () => undefined, pkg: unknown = { name: 'lib', scripts: { test: 'jest' }, dependencies: { dep: '^1.0.0' } }): FakeHttp {
  return fakeFetch((call) => {
    const custom = override(call);
    if (custom !== undefined) return custom;
    const { pathname } = new URL(call.url);
    if (call.url.startsWith('https://api.github.com')) {
      if (pathname === '/repos/octo/lib') return jsonResponse({ name: 'lib', owner: { login: 'octo' }, default_branch: 'main', archived: false, stargazers_count: 1, forks_count: 0, open_issues_count: 0, license: null, html_url: 'https://github.com/octo/lib' });
      if (pathname.endsWith('/commits')) return jsonResponse([{ sha: 'abc', html_url: 'https://github.com/octo/lib/commit/abc', commit: { committer: { date: '2020-01-01T00:00:00Z' } } }]);
      if (pathname.includes('/git/trees/')) return jsonResponse({ tree: [{ path: 'package.json', type: 'blob' }], truncated: false });
      if (pathname.endsWith('/contents/package.json')) return jsonResponse({ type: 'file', encoding: 'base64', content: b64(typeof pkg === 'string' ? pkg : JSON.stringify(pkg)) });
    }
    if (call.url === 'https://registry.npmjs.org/dep') return jsonResponse({ 'dist-tags': { latest: '1.0.0' }, versions: { '1.0.0': {} }, time: { '1.0.0': '2019-01-01T00:00:00.000Z' } });
    if (call.url.endsWith('/v1/querybatch')) return jsonResponse({ results: [{}] });
    if (call.url.startsWith('https://endoflife.date')) return jsonResponse({ result: { releases: [{ name: '12', releaseDate: '2019-04-23', eolFrom: '2022-04-30' }] } });
    return jsonResponse({ message: 'Not Found' }, 404);
  });
}
const run = (http: FakeHttp, repo = 'octo/lib', extra = {}) => handleAutopsy(get(repo), { fetch: http.fetch, now: NOW, ...extra });

describe('success', () => {
  it('returns the recorded kriskowal/q autopsy as JSON that validates against the schema', async () => {
    const response = await handleAutopsy(get('https://github.com/kriskowal/q'), { fetch: replayFetch(recorded.exchanges).fetch, now: NOW });
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('application/json');
    const body = AutopsySchema.parse(await response.json());
    expect(body.engineVersion).toBe(ENGINE_VERSION);
    expect(body.fetchedAt).toBe(evidenceFixture('kriskowal__q').fetchedAt);
    expect(body.repo.name).toBe('q');
    expect(body.verdict).toBe('Long dead');
  });

  it('sends the cache header exactly as the spec says', async () => {
    const response = await run(world());
    expect(response.headers.get('cache-control')).toBe('public, s-maxage=86400, stale-while-revalidate=604800');
    expect(CACHE_CONTROL).toBe('public, s-maxage=86400, stale-while-revalidate=604800');
  });

  it('gives identical bodies for identical evidence and the same now', async () => {
    const a = await (await run(world())).text();
    const b = await (await run(world())).text();
    expect(a).toBe(b);
  });
});

describe('error table', () => {
  it('invalid reference: 400 with the requirement 1.2 message, and no data source is called', async () => {
    for (const bad of ['not a repo', 'https://gitlab.com/a/b', '../../etc/passwd']) {
      const http = world();
      const response = await run(http, bad);
      expect(response.status, bad).toBe(400);
      expect(await errorOf(response)).toEqual({ code: 'invalid_repo', message: 'Paste a GitHub repository URL, like github.com/owner/repo.' });
      expect(http.calls).toHaveLength(0);
    }
  });

  it('missing, empty or oversized repo parameter: 400 with the same message', async () => {
    for (const request of [get(), get(''), get('x'.repeat(400)), new Request('https://seance.test/api/autopsy?other=1')]) {
      const http = world();
      const response = await handleAutopsy(request, { fetch: http.fetch, now: NOW });
      expect(response.status).toBe(400);
      expect((await errorOf(response)).message).toBe('Paste a GitHub repository URL, like github.com/owner/repo.');
      expect(http.calls).toHaveLength(0);
    }
  });

  it('private or missing repository: 404', async () => {
    const response = await run(world(), 'octo/ghost');
    expect(response.status).toBe(404);
    expect(await errorOf(response)).toEqual({ code: 'not_found', message: 'This repository is private or does not exist.' });
  });

  it('no root package.json: 422', async () => {
    const response = await run(world((c) => (c.url.includes('/contents/package.json') ? jsonResponse({}, 404) : undefined)));
    expect(response.status).toBe(422);
    expect(await errorOf(response)).toEqual({ code: 'no_package_json', message: 'Séance only examines npm projects for now: no package.json at the repository root.' });
  });

  it('GitHub rate limit: 503 with the retry time', async () => {
    const limited = jsonResponse({ message: 'API rate limit exceeded' }, 403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(NOW.getTime() / 1000 + 17 * 60) });
    for (const status of [403, 429]) {
      const response = await run(world(() => (status === 403 ? limited.clone() : jsonResponse({}, 429, { 'x-ratelimit-reset': String(NOW.getTime() / 1000 + 17 * 60) }))));
      expect(response.status).toBe(503);
      expect(await errorOf(response)).toEqual({ code: 'rate_limited', message: 'GitHub rate limit reached. Try again in about 17 minutes.' });
    }
  });

  it('npm, OSV.dev or endoflife.date failing: 200 with those sections unknown', async () => {
    const cases: [string, (c: Call) => Response | undefined, string][] = [
      ['npm', (c) => (c.url.startsWith('https://registry.npmjs.org') ? jsonResponse({}, 500) : undefined), 'packages'],
      ['osv', (c) => (c.url.startsWith('https://api.osv.dev') ? jsonResponse({}, 500) : undefined), 'vulns'],
      ['endoflife', (c) => (c.url.startsWith('https://endoflife.date') ? jsonResponse({}, 500) : undefined), 'nodeCycles'],
    ];
    for (const [name, override, section] of cases) {
      const response = await run(world(override));
      expect(response.status, name).toBe(200);
      const body = AutopsySchema.parse(await response.json());
      expect(body.unknownSections, name).toContain(section);
      expect(response.headers.get('cache-control'), name).toBe(CACHE_CONTROL);
    }
  });

  it('npm network failure and timeout: 200 with the package unknown', async () => {
    const down = world((c) => {
      if (c.url.startsWith('https://registry.npmjs.org')) throw new TypeError('socket hang up');
      return undefined;
    });
    const response = await run(down);
    expect(response.status).toBe(200);
    expect(AutopsySchema.parse(await response.json()).dependencies[0]?.status).toBe('unknown');
  });

  it('collection budget exhausted: 200 partial autopsy with unfetched dependencies unknown', async () => {
    const hang = world((c) => (c.url.startsWith('https://registry.npmjs.org') ? (new Promise<Response>(() => undefined) as unknown as Response) : undefined));
    const response = await run(hang, 'octo/lib', { budgetMs: 80 });
    expect(response.status).toBe(200);
    const body = AutopsySchema.parse(await response.json());
    expect(body.dependencies.map((d) => d.status)).toEqual(['unknown']);
    expect(body.unknownSections).toContain('packages');
  });

  it('malformed package.json: 422', async () => {
    const response = await run(world(undefined, '{ "name": '));
    expect(response.status).toBe(422);
    expect(await errorOf(response)).toEqual({ code: 'invalid_package_json', message: 'package.json at the repository root is not valid JSON.' });
  });

  it('GitHub failing (500, network error, timeout) is 503 and never a 500', async () => {
    const cases: [string, (c: Call) => Response | undefined][] = [
      ['http 500', (c) => (c.url.endsWith('/repos/octo/lib') ? jsonResponse({}, 500) : undefined)],
      ['http 502 on the tree', (c) => (c.url.includes('/git/trees/') ? jsonResponse({}, 502) : undefined)],
      ['network', () => { throw new TypeError('ECONNRESET'); }],
      ['invalid body', (c) => (c.url.endsWith('/repos/octo/lib') ? new Response('<html>oops</html>') : undefined)],
    ];
    for (const [name, override] of cases) {
      const response = await run(world(override));
      expect(response.status, name).toBe(503);
      expect(await errorOf(response)).toEqual({ code: 'github_unavailable', message: 'GitHub did not respond. Try again in a minute.' });
    }
    const timeout = await run(world((c) => (c.url.startsWith('https://api.github.com') ? (new Promise<Response>(() => undefined) as unknown as Response) : undefined)), 'octo/lib', { budgetMs: 50 });
    expect(timeout.status).toBe(503);
    expect((await errorOf(timeout)).code).toBe('github_unavailable');
  });

  it('repository without commits: 422', async () => {
    for (const empty of [jsonResponse({ message: 'Git Repository is empty.' }, 409), jsonResponse([])]) {
      const response = await run(world((c) => (c.url.includes('/commits') ? empty.clone() : undefined)));
      expect(response.status).toBe(422);
      expect(await errorOf(response)).toEqual({ code: 'no_commits', message: 'This repository has no commits, so there is no time of death.' });
    }
  });

  it('every failed request is JSON { error: { code, message } }, uncached, and never a 500 for a data source', async () => {
    const failures: Response[] = [];
    failures.push(await run(world(), 'nope'));
    failures.push(await run(world(), 'octo/ghost'));
    failures.push(await run(world(() => jsonResponse({}, 500))));
    failures.push(await run(world(undefined, 'not json')));
    for (const response of failures) {
      expect(response.status).not.toBe(500);
      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(response.headers.get('content-type')).toContain('application/json');
      const body = (await response.json()) as ErrorBody;
      expect(Object.keys(body)).toEqual(['error']);
      expect(Object.keys(body.error).sort()).toEqual(['code', 'message']);
      expect(body.error.message).toMatch(/\.$/);
    }
  });

  it('answers 500 only for a bug on our side, with a plain message', async () => {
    const response = await handleAutopsy(get('octo/lib'), { fetch: world().fetch, now: 'not a date' as unknown as Date });
    expect(response.status).toBe(500);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await errorOf(response)).toEqual({ code: 'internal', message: 'Something went wrong on our side. Try again in a minute.' });
  });
});
