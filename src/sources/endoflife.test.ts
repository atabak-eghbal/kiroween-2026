import { describe, expect, it } from 'vitest';
import { ENDOFLIFE_URL, fetchNodeCycles } from './endoflife.js';
import { fakeFetch, jsonResponse, replayFetch } from './http-fixture.js';
import { httpFixture } from './test-fixtures.js';

const NOW = new Date('2026-11-28T12:00:00.000Z');

describe('fetchNodeCycles', () => {
  it('maps the recorded v1 response to cycles', async () => {
    const http = replayFetch(httpFixture('kriskowal__q').exchanges);
    const result = await fetchNodeCycles({ fetch: http.fetch, now: NOW });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const byCycle = new Map(result.value.map((c) => [c.cycle, c]));
    // endoflife.date lists Node 4 and later; legacy 0.x cycles are absent from the recorded response.
    expect(byCycle.get('12')?.eol).toBe('2022-04-30');
    expect(byCycle.get('12')?.released).toBe('2019-04-23');
    expect(byCycle.get('4')?.eol).toBe('2018-04-30');
    expect(byCycle.has('0.10')).toBe(false);
    expect(http.calls[0]?.url).toBe(ENDOFLIFE_URL);
  });

  it('uses false for a release that has no end-of-life date', async () => {
    const body = { result: { releases: [{ name: '99', releaseDate: '2030-01-01', eolFrom: null }] } };
    const result = await fetchNodeCycles({ fetch: fakeFetch(() => jsonResponse(body)).fetch, now: NOW });
    expect(result).toEqual({ ok: true, value: [{ cycle: '99', eol: false, released: '2030-01-01' }] });
  });

  it('accepts the legacy array shape', async () => {
    const body = [{ cycle: '10', releaseDate: '2018-04-24', eol: '2021-04-30' }, { cycle: '22', releaseDate: '2024-04-24', eol: false }];
    const result = await fetchNodeCycles({ fetch: fakeFetch(() => jsonResponse(body)).fetch, now: NOW });
    expect(result).toEqual({
      ok: true,
      value: [{ cycle: '10', eol: '2021-04-30', released: '2018-04-24' }, { cycle: '22', eol: false, released: '2024-04-24' }],
    });
  });

  it('returns typed errors for an unknown shape, an HTTP error and a network failure', async () => {
    expect(await fetchNodeCycles({ fetch: fakeFetch(() => jsonResponse({ hello: 1 })).fetch, now: NOW })).toMatchObject({ ok: false, error: { kind: 'invalid' } });
    expect(await fetchNodeCycles({ fetch: fakeFetch(() => jsonResponse({}, 502)).fetch, now: NOW })).toMatchObject({ ok: false, error: { kind: 'http', status: 502 } });
    const down = fakeFetch(() => {
      throw new TypeError('boom');
    });
    expect(await fetchNodeCycles({ fetch: down.fetch, now: NOW })).toMatchObject({ ok: false, error: { kind: 'network' } });
  });
});
