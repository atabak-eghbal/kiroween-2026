import { describe, expect, it } from 'vitest';
import { fakeFetch, jsonResponse, replayFetch } from './http-fixture.js';
import { fetchPackageFacts, packumentUrl } from './npm.js';
import { httpFixture } from './test-fixtures.js';

const NOW = new Date('2026-11-28T12:00:00.000Z');
const run = (name: string, response: Response | (() => Response)) =>
  fetchPackageFacts(name, { fetch: fakeFetch(() => (typeof response === 'function' ? response() : response)).fetch, now: NOW });

describe('packumentUrl', () => {
  it('encodes scoped names as @scope%2Fname', () => {
    expect(packumentUrl('@babel/core')).toBe('https://registry.npmjs.org/@babel%2Fcore');
    expect(packumentUrl('left-pad')).toBe('https://registry.npmjs.org/left-pad');
  });
  it('cannot be steered to another path by a hostile name', () => {
    expect(packumentUrl('../../etc/passwd')).toBe('https://registry.npmjs.org/..%2F..%2Fetc%2Fpasswd');
  });
});

describe('fetchPackageFacts on recorded responses', () => {
  const recorded = httpFixture('kriskowal__q').exchanges.filter((e) => e.request.url.startsWith('https://registry.npmjs.org/'));

  it('keeps versions, publish dates, deprecation messages and the latest tag of jasmine-node', async () => {
    const http = replayFetch(recorded);
    const result = await fetchPackageFacts('jasmine-node', { fetch: http.fetch, now: NOW });
    expect(result.ok).toBe(true);
    if (!result.ok || !('versions' in result.value)) return;
    const facts = result.value;
    expect(facts.versions['1.11.0']?.published).toMatch(/^2013-/);
    expect(facts.versions['1.11.0']?.deprecated).toContain('jasmine-node');
    expect(facts.latest in facts.versions).toBe(true);
    expect(Object.keys(facts.versions).length).toBeGreaterThan(10);
    expect(http.calls[0]?.url).toBe('https://registry.npmjs.org/jasmine-node');
    expect(http.calls[0]?.headers['User-Agent']).toBe('seance-autopsy');
    expect(http.calls[0]?.headers.Authorization).toBeUndefined();
  });

  it('parses every recorded packument into valid facts', async () => {
    const http = replayFetch(recorded);
    for (const name of ['opener', 'matcha', 'jshint', 'grunt', 'grunt-cli', 'grunt-contrib-uglify', 'promises-aplus-tests', 'cover']) {
      const result = await fetchPackageFacts(name, { fetch: http.fetch, now: NOW });
      expect(result.ok, name).toBe(true);
      if (result.ok && 'versions' in result.value) expect(result.value.latest in result.value.versions).toBe(true);
    }
  });
});

describe('fetchPackageFacts', () => {
  it('maps 404 to missing', async () => {
    expect(await run('gone', jsonResponse({ error: 'Not found' }, 404))).toEqual({ ok: true, value: { missing: true } });
  });

  it('treats a packument with no versions (unpublished) as missing', async () => {
    const unpublished = { name: 'x', time: { created: '2015-01-01T00:00:00.000Z', unpublished: { time: '2016-01-01T00:00:00.000Z' } } };
    expect(await run('x', jsonResponse(unpublished))).toEqual({ ok: true, value: { missing: true } });
  });

  it('drops versions without a publish date or with an invalid version string', async () => {
    const packument = {
      'dist-tags': { latest: '1.1.0' },
      versions: { '1.0.0': {}, '1.1.0': { deprecated: 'use 2' }, '1.2.0': {}, 'not-a-version': {} },
      time: { '1.0.0': '2020-01-01T00:00:00.000Z', '1.1.0': '2020-02-01T00:00:00.000Z', 'not-a-version': '2020-03-01T00:00:00.000Z' },
    };
    expect(await run('p', jsonResponse(packument))).toEqual({
      ok: true,
      value: { versions: { '1.0.0': { published: '2020-01-01T00:00:00.000Z' }, '1.1.0': { published: '2020-02-01T00:00:00.000Z', deprecated: 'use 2' } }, latest: '1.1.0' },
    });
  });

  it('ignores empty and non-string deprecation values', async () => {
    const packument = {
      'dist-tags': { latest: '1.0.0' },
      versions: { '1.0.0': { deprecated: '' }, '1.0.1': { deprecated: false } },
      time: { '1.0.0': '2020-01-01T00:00:00.000Z', '1.0.1': '2020-01-02T00:00:00.000Z' },
    };
    const result = await run('p', jsonResponse(packument));
    expect(result.ok && 'versions' in result.value && result.value.versions['1.0.0']).toEqual({ published: '2020-01-01T00:00:00.000Z' });
    expect(result.ok && 'versions' in result.value && result.value.versions['1.0.1']).toEqual({ published: '2020-01-02T00:00:00.000Z' });
  });

  it('falls back to the highest stable version when there is no latest tag', async () => {
    const packument = {
      versions: { '1.0.0': {}, '2.0.0-beta.1': {}, '1.5.0': {} },
      time: { '1.0.0': '2020-01-01T00:00:00.000Z', '2.0.0-beta.1': '2020-02-01T00:00:00.000Z', '1.5.0': '2020-03-01T00:00:00.000Z' },
    };
    const result = await run('p', jsonResponse(packument));
    expect(result.ok && 'versions' in result.value && result.value.latest).toBe('1.5.0');
  });

  it('returns typed errors for server errors, bad JSON, bad shape and timeouts', async () => {
    expect(await run('p', jsonResponse({}, 503))).toMatchObject({ ok: false, error: { kind: 'http', status: 503 } });
    expect(await run('p', new Response('<html>', { status: 200 }))).toMatchObject({ ok: false, error: { kind: 'invalid' } });
    expect(await run('p', jsonResponse({ versions: 'nope' }))).toMatchObject({ ok: false, error: { kind: 'invalid' } });
    const slow = fakeFetch(() => new Promise<Response>(() => undefined));
    const timedOut = await fetchPackageFacts('p', { fetch: slow.fetch, now: NOW, signal: AbortSignal.timeout(20) });
    expect(timedOut).toMatchObject({ ok: false, error: { kind: 'timeout' } });
  });
});
