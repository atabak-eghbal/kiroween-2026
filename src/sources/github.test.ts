import { describe, expect, it, vi } from 'vitest';
import { fakeFetch, jsonResponse, replayFetch } from './http-fixture.js';
import type { Call } from './http-fixture.js';
import { fetchGithub } from './github.js';
import { REQUEST_TIMEOUT_MS } from './http.js';
import { httpFixture } from './test-fixtures.js';

const NOW = new Date('2026-11-28T12:00:00.000Z');
const ref = { owner: 'octo', repo: 'lib' };
const b64 = (text: string): string => btoa(text);

const repoBody = (extra: object = {}) => ({
  name: 'lib',
  owner: { login: 'octo' },
  default_branch: 'main',
  archived: false,
  private: false,
  stargazers_count: 5,
  forks_count: 1,
  open_issues_count: 2,
  license: { spdx_id: 'MIT', name: 'MIT License' },
  html_url: 'https://github.com/octo/lib',
  ...extra,
});
const commitsBody = [{ sha: 'abc', html_url: 'https://github.com/octo/lib/commit/abc', commit: { committer: { date: '2019-03-01T10:00:00Z' }, author: { date: '2019-02-01T10:00:00Z' } } }];
const fileBody = (text: string) => ({ type: 'file', encoding: 'base64', content: b64(text) });

/** A GitHub that serves a small healthy repository; `override` replaces answers by URL fragment. */
function github(override: Record<string, Response | (() => Response)> = {}, pkg = '{"name":"lib"}', tree: object = { tree: [{ path: 'package.json', type: 'blob' }], truncated: false }) {
  return fakeFetch((call: Call) => {
    for (const [fragment, response] of Object.entries(override)) {
      if (call.url.includes(fragment)) return typeof response === 'function' ? response() : response;
    }
    if (call.url.endsWith('/repos/octo/lib')) return jsonResponse(repoBody());
    if (call.url.includes('/commits?')) return jsonResponse(commitsBody);
    if (call.url.includes('/git/trees/')) return jsonResponse(tree);
    if (call.url.includes('/contents/package.json')) return jsonResponse(fileBody(pkg));
    return jsonResponse({ message: 'Not Found' }, 404);
  });
}

describe('fetchGithub on recorded responses', () => {
  const recorded = httpFixture('kriskowal__q');

  it('turns the recorded kriskowal/q responses into facts pinned to the last commit', async () => {
    const http = replayFetch(recorded.exchanges);
    const result = await fetchGithub({ owner: 'kriskowal', repo: 'q' }, { fetch: http.fetch, now: NOW });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const facts = result.value;
    expect(facts.repo).toMatchObject({ owner: 'kriskowal', name: 'q', defaultBranch: 'master', htmlUrl: 'https://github.com/kriskowal/q' });
    expect(facts.lastCommit.date).toBe('2021-09-15T14:47:43.000Z');
    expect(facts.lastCommit.sha).toMatch(/^[0-9a-f]{40}$/);
    expect(facts.tree.paths).toContain('package.json');
    expect(facts.packageJson.devDependencies.grunt).toBe('~0.4.1');
    expect(facts.packageJson.engines?.node).toBe('>=0.6.0');
    expect(facts.travisNodeVersions.length).toBeGreaterThan(0);
    expect(facts.nvmrc).toBeNull();
    // Only the four documented calls, plus .travis.yml because the tree lists it.
    expect(http.calls.map((c) => new URL(c.url).pathname.replace(/[0-9a-f]{40}/, '<sha>'))).toEqual([
      '/repos/kriskowal/q',
      '/repos/kriskowal/q/commits',
      '/repos/kriskowal/q/git/trees/<sha>',
      '/repos/kriskowal/q/contents/package.json',
      '/repos/kriskowal/q/contents/.travis.yml',
    ]);
  });

  it('maps the recorded 404 to not-found', async () => {
    const http = replayFetch(httpFixture('kriskowal__seance-no-such-repo').exchanges);
    const result = await fetchGithub({ owner: 'kriskowal', repo: 'seance-no-such-repo' }, { fetch: http.fetch, now: NOW });
    expect(result).toMatchObject({ ok: false, error: { kind: 'not-found' } });
  });

  it('maps a recorded repository without package.json to no-package-json', async () => {
    const http = replayFetch(httpFixture('octocat__hello-world').exchanges);
    const result = await fetchGithub({ owner: 'octocat', repo: 'Hello-World' }, { fetch: http.fetch, now: NOW });
    expect(result).toMatchObject({ ok: false, error: { kind: 'no-package-json' } });
  });
});

describe('fetchGithub requests', () => {
  it('sends the descriptive User-Agent, API version and the token to GitHub', async () => {
    const http = github();
    await fetchGithub(ref, { fetch: http.fetch, now: NOW, token: 'test-token' });
    for (const call of http.calls) {
      expect(call.headers['User-Agent']).toBe('seance-autopsy');
      expect(call.headers.Accept).toBe('application/vnd.github+json');
      expect(call.headers['X-GitHub-Api-Version']).toBe('2022-11-28');
      expect(call.headers.Authorization).toBe('Bearer test-token');
    }
  });

  it('sends no Authorization header without a token', async () => {
    const http = github();
    await fetchGithub(ref, { fetch: http.fetch, now: NOW });
    expect(http.calls.every((c) => c.headers.Authorization === undefined)).toBe(true);
  });

  it('uses the 10 s timeout on every request', async () => {
    const spy = vi.spyOn(AbortSignal, 'timeout');
    await fetchGithub(ref, { fetch: github().fetch, now: NOW });
    expect(spy).toHaveBeenCalledWith(REQUEST_TIMEOUT_MS);
    spy.mockRestore();
  });

  it('reads the committer date as the time of death and normalizes it to ISO', async () => {
    const result = await fetchGithub(ref, { fetch: github().fetch, now: NOW });
    expect(result.ok && result.value.lastCommit.date).toBe('2019-03-01T10:00:00.000Z');
  });

  it('fetches .nvmrc and .travis.yml when the root tree lists them', async () => {
    const tree = { tree: [{ path: 'package.json', type: 'blob' }, { path: '.nvmrc', type: 'blob' }, { path: '.travis.yml', type: 'blob' }, { path: 'src', type: 'tree' }], truncated: false };
    const http = fakeFetch((call) => {
      if (call.url.endsWith('/repos/octo/lib')) return jsonResponse(repoBody());
      if (call.url.includes('/commits?')) return jsonResponse(commitsBody);
      if (call.url.includes('/git/trees/')) return jsonResponse(tree);
      if (call.url.includes('/contents/package.json')) return jsonResponse(fileBody('{}'));
      if (call.url.includes('/contents/.nvmrc')) return jsonResponse(fileBody('v8.9.0\n'));
      if (call.url.includes('/contents/.travis.yml')) return jsonResponse(fileBody('node_js:\n  - 6\n  - 8\n'));
      return jsonResponse({}, 404);
    });
    const result = await fetchGithub(ref, { fetch: http.fetch, now: NOW });
    expect(result.ok && result.value.nvmrc).toBe('v8.9.0\n');
    expect(result.ok && result.value.travisNodeVersions).toEqual(['6', '8']);
    // Directories are not part of the file list.
    expect(result.ok && result.value.tree.paths).not.toContain('src');
  });

  it('does not request files the tree does not list', async () => {
    const http = github();
    await fetchGithub(ref, { fetch: http.fetch, now: NOW });
    expect(http.calls.some((c) => c.url.includes('.nvmrc') || c.url.includes('.travis.yml'))).toBe(false);
  });

  it('asks for the optional files directly when the tree is truncated, and treats 404 as absent', async () => {
    const http = github({}, '{}', { tree: [{ path: 'package.json', type: 'blob' }], truncated: true });
    const result = await fetchGithub(ref, { fetch: http.fetch, now: NOW });
    expect(http.calls.some((c) => c.url.includes('/contents/.nvmrc'))).toBe(true);
    expect(result.ok && result.value.tree.truncated).toBe(true);
    expect(result.ok && result.value.nvmrc).toBeNull();
  });

  it('falls back to the raw media type when GitHub returns no inline content', async () => {
    let raw = 0;
    const http = fakeFetch((call) => {
      if (call.url.endsWith('/repos/octo/lib')) return jsonResponse(repoBody());
      if (call.url.includes('/commits?')) return jsonResponse(commitsBody);
      if (call.url.includes('/git/trees/')) return jsonResponse({ tree: [], truncated: false });
      if (call.headers.Accept === 'application/vnd.github.raw+json') {
        raw++;
        return new Response('{"name":"big"}');
      }
      return jsonResponse({ type: 'file', encoding: 'none', content: '' });
    });
    const result = await fetchGithub(ref, { fetch: http.fetch, now: NOW });
    expect(raw).toBe(1);
    expect(result.ok && result.value.packageJson.name).toBe('big');
  });

  it('keeps only string dependency entries and tolerates odd package.json shapes', async () => {
    const pkg = JSON.stringify({ name: 'lib', engines: { node: '>=8' }, scripts: { test: 'x', bad: 1 }, dependencies: { a: '^1.0.0', b: 2, c: null }, devDependencies: [], __proto__x: 1 });
    const result = await fetchGithub(ref, { fetch: github({}, pkg).fetch, now: NOW });
    expect(result.ok && result.value.packageJson).toEqual({ name: 'lib', engines: { node: '>=8' }, scripts: { test: 'x' }, dependencies: { a: '^1.0.0' }, devDependencies: {} });
  });
});

describe('fetchGithub errors', () => {
  const run = (http: { fetch: typeof fetch }, extra = {}) => fetchGithub(ref, { fetch: http.fetch, now: NOW, ...extra });

  it('treats a private repository as not found', async () => {
    const result = await run(github({ '/repos/octo/lib': jsonResponse(repoBody({ private: true })) }));
    expect(result).toMatchObject({ ok: false, error: { kind: 'not-found' } });
  });

  it('reports a rate limit with the reset time in whole minutes', async () => {
    const reset = String(Math.floor(NOW.getTime() / 1000) + 12 * 60);
    const limited = jsonResponse({ message: 'rate limit exceeded' }, 403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': reset });
    const result = await run(github({ '/repos/octo/lib': limited }));
    expect(result).toMatchObject({
      ok: false,
      error: { kind: 'rate-limited', resetAt: '2026-11-28T12:12:00.000Z', message: 'GitHub rate limit reached. Try again in about 12 minutes.' },
    });
  });

  it('reports a 429 with retry-after, and a limit without a reset time', async () => {
    const withRetry = await run(github({ '/repos/octo/lib': jsonResponse({}, 429, { 'retry-after': '60' }) }));
    expect(withRetry).toMatchObject({ ok: false, error: { kind: 'rate-limited', message: 'GitHub rate limit reached. Try again in about 1 minute.' } });
    const bare = await run(github({ '/repos/octo/lib': jsonResponse({}, 429) }));
    expect(bare).toMatchObject({ ok: false, error: { kind: 'rate-limited', message: 'GitHub rate limit reached. Try again in a few minutes.' } });
  });

  it('detects a rate limit that strikes on a later call', async () => {
    const limited = jsonResponse({}, 403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(NOW.getTime() / 1000 + 60) });
    expect(await run(github({ '/git/trees/': limited }))).toMatchObject({ ok: false, error: { kind: 'rate-limited' } });
  });

  it('does not call a plain 403 a rate limit', async () => {
    const result = await run(github({ '/repos/octo/lib': jsonResponse({ message: 'blocked' }, 403, { 'x-ratelimit-remaining': '10' }) }));
    expect(result).toMatchObject({ ok: false, error: { kind: 'http', status: 403 } });
  });

  it('maps server errors and bad tokens to http errors', async () => {
    expect(await run(github({ '/repos/octo/lib': jsonResponse({}, 500) }))).toMatchObject({ ok: false, error: { kind: 'http', status: 500 } });
    expect(await run(github({ '/repos/octo/lib': jsonResponse({}, 401) }))).toMatchObject({ ok: false, error: { kind: 'http', status: 401 } });
  });

  it('does not report a missing sub-resource as a missing repository', async () => {
    expect(await run(github({ '/git/trees/': jsonResponse({}, 404) }))).toMatchObject({ ok: false, error: { kind: 'http' } });
    expect(await run(github({ '/commits?': jsonResponse({}, 404) }))).toMatchObject({ ok: false, error: { kind: 'http' } });
  });

  it('reports a repository without commits (409 and empty list)', async () => {
    expect(await run(github({ '/commits?': jsonResponse({ message: 'Git Repository is empty.' }, 409) }))).toMatchObject({ ok: false, error: { kind: 'empty-repository' } });
    expect(await run(github({ '/commits?': jsonResponse([]) }))).toMatchObject({ ok: false, error: { kind: 'empty-repository' } });
  });

  it('reports invalid and non-object package.json', async () => {
    expect(await run(github({}, '{ not json'))).toMatchObject({ ok: false, error: { kind: 'invalid-package-json' } });
    expect(await run(github({}, '[]'))).toMatchObject({ ok: false, error: { kind: 'invalid-package-json' } });
    expect(await run(github({}, 'null'))).toMatchObject({ ok: false, error: { kind: 'invalid-package-json' } });
  });

  it('treats a package.json directory as absent', async () => {
    const result = await run(github({ '/contents/package.json': jsonResponse([{ type: 'file', name: 'x' }]) }));
    expect(result).toMatchObject({ ok: false, error: { kind: 'no-package-json' } });
  });

  it('rejects responses with an unexpected shape without leaking validator output', async () => {
    const result = await run(github({ '/repos/octo/lib': jsonResponse({ name: 1 }) }));
    expect(result).toEqual({ ok: false, error: { kind: 'invalid', message: 'The response had an unexpected shape.', status: 200 } });
  });

  it('reports network failures and an aborted budget as typed errors, never throws', async () => {
    const down = fakeFetch(() => {
      throw new TypeError('fetch failed: https://api.github.com/?token=secret');
    });
    const network = await run(down);
    expect(network).toEqual({ ok: false, error: { kind: 'network', message: 'The request failed.' } });
    const aborted = await run(github(), { signal: AbortSignal.abort() });
    expect(aborted).toMatchObject({ ok: false, error: { kind: 'timeout' } });
  });
});
