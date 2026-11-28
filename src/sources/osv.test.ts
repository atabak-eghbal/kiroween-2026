import { describe, expect, it } from 'vitest';
import { fakeFetch, jsonResponse, replayFetch } from './http-fixture.js';
import { BATCH_SIZE, MAX_DETAILS, advisoryUrl, fetchAdvisories, fetchAdvisory, queryVulnerabilityIds } from './osv.js';
import { httpFixture } from './test-fixtures.js';

const NOW = new Date('2026-11-28T12:00:00.000Z');
const recorded = httpFixture('kriskowal__q').exchanges.filter((e) => e.request.url.startsWith('https://api.osv.dev/'));

describe('queryVulnerabilityIds on the recorded response', () => {
  it('posts npm queries and returns the advisory IDs in query order', async () => {
    const batch = recorded.find((e) => e.request.method === 'POST');
    const queries = (batch?.request.body as { queries: { package: { name: string }; version: string }[] }).queries.map((q) => ({ name: q.package.name, version: q.version }));
    const http = replayFetch(recorded);
    const result = await queryVulnerabilityIds(queries, { fetch: http.fetch, now: NOW });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toHaveLength(queries.length);
    const grunt = queries.findIndex((q) => q.name === 'grunt');
    expect(result.value[grunt]?.length).toBeGreaterThan(0);
    expect((http.calls[0]?.body as { queries: { package: { ecosystem: string } }[] }).queries.every((q) => q.package.ecosystem === 'npm')).toBe(true);
  });
});

describe('fetchAdvisory on recorded details', () => {
  it('keeps the summary, a normalized severity and an osv.dev link', async () => {
    const http = replayFetch(recorded);
    const ids = recorded.filter((e) => e.request.method === 'GET').map((e) => e.request.url.split('/').pop() as string);
    const advisories = await Promise.all(ids.map((id) => fetchAdvisory(id, { fetch: http.fetch, now: NOW })));
    expect(advisories.length).toBeGreaterThan(0);
    for (const a of advisories) {
      expect(a).not.toBeNull();
      expect(a?.url).toMatch(/^https:\/\/osv\.dev\/vulnerability\/GHSA-/);
      expect(['critical', 'high', 'moderate', 'low', 'unknown']).toContain(a?.severity);
      expect(a?.summary).toBeTruthy();
    }
  });
});

describe('queryVulnerabilityIds', () => {
  const queries = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `pkg-${i}`, version: '1.0.0' }));
  const echo = (call: { body?: unknown }) => {
    const n = (call.body as { queries: unknown[] }).queries.length;
    return jsonResponse({ results: Array.from({ length: n }, () => ({ vulns: [{ id: 'B' }, { id: 'A' }, { id: 'A' }] })) });
  };

  it('splits 250 queries into batches of at most 100 and keeps order', async () => {
    const http = fakeFetch(echo);
    const result = await queryVulnerabilityIds(queries(250), { fetch: http.fetch, now: NOW });
    expect(http.calls.map((c) => (c.body as { queries: unknown[] }).queries.length)).toEqual([BATCH_SIZE, BATCH_SIZE, 50]);
    expect(result.ok && result.value).toHaveLength(250);
    expect(result.ok && result.value[0]).toEqual(['A', 'B']);
  });

  it('fails the whole lookup when any batch fails', async () => {
    let n = 0;
    const http = fakeFetch((c) => (++n === 2 ? jsonResponse({}, 500) : echo(c)));
    expect(await queryVulnerabilityIds(queries(150), { fetch: http.fetch, now: NOW })).toMatchObject({ ok: false, error: { kind: 'http', status: 500 } });
  });

  it('rejects a response whose result count does not match the query count', async () => {
    const http = fakeFetch(() => jsonResponse({ results: [] }));
    expect(await queryVulnerabilityIds(queries(2), { fetch: http.fetch, now: NOW })).toMatchObject({ ok: false, error: { kind: 'invalid' } });
  });

  it('makes no request for no queries', async () => {
    const http = fakeFetch(echo);
    expect(await queryVulnerabilityIds([], { fetch: http.fetch, now: NOW })).toEqual({ ok: true, value: [] });
    expect(http.calls).toHaveLength(0);
  });
});

describe('fetchAdvisory and fetchAdvisories', () => {
  const detail = (id: string, severity?: string) => jsonResponse({ id, summary: `Summary of ${id}`, database_specific: severity === undefined ? {} : { severity } });

  it('maps severities and treats MEDIUM like MODERATE', async () => {
    const out: string[] = [];
    for (const raw of ['CRITICAL', 'HIGH', 'MODERATE', 'MEDIUM', 'LOW', 'weird', undefined]) {
      const a = await fetchAdvisory('X', { fetch: fakeFetch(() => detail('X', raw)).fetch, now: NOW });
      out.push(a?.severity ?? 'null');
    }
    expect(out).toEqual(['critical', 'high', 'moderate', 'moderate', 'low', 'unknown', 'unknown']);
  });

  it('drops withdrawn advisories and keeps ID and link when details fail', async () => {
    const withdrawn = await fetchAdvisory('W', { fetch: fakeFetch(() => jsonResponse({ id: 'W', withdrawn: '2024-01-01T00:00:00Z' })).fetch, now: NOW });
    expect(withdrawn).toBeNull();
    const failed = await fetchAdvisory('F/1', { fetch: fakeFetch(() => jsonResponse({}, 500)).fetch, now: NOW });
    expect(failed).toEqual({ id: 'F/1', severity: 'unknown', url: advisoryUrl('F/1') });
    expect(advisoryUrl('F/1')).toBe('https://osv.dev/vulnerability/F%2F1');
  });

  it('fetches details for at most 50 unique IDs, sorted, and keeps the rest as bare links', async () => {
    const ids = Array.from({ length: 60 }, (_, i) => `ID-${String(i).padStart(3, '0')}`);
    const http = fakeFetch((c) => detail(c.url.split('/').pop() as string, 'HIGH'));
    const out = await fetchAdvisories([...ids, ...ids], { fetch: http.fetch, now: NOW });
    expect(http.calls).toHaveLength(MAX_DETAILS);
    expect(out.size).toBe(60);
    expect(out.get('ID-000')).toMatchObject({ severity: 'high', summary: 'Summary of ID-000' });
    expect(out.get('ID-059')).toEqual({ id: 'ID-059', severity: 'unknown', url: advisoryUrl('ID-059') });
  });
});
