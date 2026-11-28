import { z } from 'zod';
import type { Advisory, Result } from '../core/types.js';
import { readJson, request, statusError } from './http.js';
import { MAX_IN_FLIGHT, mapPool } from './pool.js';
import type { SourceDeps, SourceError } from './http.js';

const API = 'https://api.osv.dev';
export const BATCH_SIZE = 100;
export const MAX_DETAILS = 50;

export type OsvQuery = { name: string; version: string };

const BatchResponse = z.object({ results: z.array(z.object({ vulns: z.array(z.object({ id: z.string().min(1) })).optional() })) });

const VulnResponse = z.object({
  id: z.string(),
  summary: z.string().optional(),
  withdrawn: z.string().optional(),
  database_specific: z.object({ severity: z.string().optional() }).passthrough().optional(),
});

export const advisoryUrl = (id: string): string => `https://osv.dev/vulnerability/${encodeURIComponent(id)}`;

const chunk = <T>(items: T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
};

/** Advisory IDs per query, in query order. Chunks of at most 100 queries; any failed chunk fails the lookup. */
export async function queryVulnerabilityIds(queries: OsvQuery[], deps: SourceDeps): Promise<Result<string[][], SourceError>> {
  const ids: string[][] = [];
  for (const part of chunk(queries, BATCH_SIZE)) {
    const body = JSON.stringify({ queries: part.map((q) => ({ package: { name: q.name, ecosystem: 'npm' }, version: q.version })) });
    const res = await request(`${API}/v1/querybatch`, deps, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
    if (!res.ok) return res;
    if (!res.value.ok) return statusError(res.value);
    const parsed = await readJson(res.value, BatchResponse);
    if (!parsed.ok) return parsed;
    if (parsed.value.results.length !== part.length) {
      return { ok: false, error: { kind: 'invalid', message: 'The response had an unexpected shape.' } };
    }
    for (const r of parsed.value.results) ids.push([...new Set((r.vulns ?? []).map((v) => v.id))].sort());
  }
  return { ok: true, value: ids };
}

function severityOf(raw: string | undefined): Advisory['severity'] {
  switch (raw?.toLowerCase()) {
    case 'critical':
      return 'critical';
    case 'high':
      return 'high';
    case 'moderate':
    case 'medium':
      return 'moderate';
    case 'low':
      return 'low';
    default:
      return 'unknown';
  }
}

/** Details for one advisory. `null` when withdrawn. A failed lookup keeps the ID and link only (severity unknown). */
export async function fetchAdvisory(id: string, deps: SourceDeps): Promise<Advisory | null> {
  const bare: Advisory = { id, severity: 'unknown', url: advisoryUrl(id) };
  const res = await request(`${API}/v1/vulns/${encodeURIComponent(id)}`, deps, { headers: { Accept: 'application/json' } });
  if (!res.ok || !res.value.ok) return bare;
  const parsed = await readJson(res.value, VulnResponse);
  if (!parsed.ok) return bare;
  if (parsed.value.withdrawn !== undefined) return null;
  const advisory: Advisory = { id, severity: severityOf(parsed.value.database_specific?.severity), url: advisoryUrl(id) };
  if (parsed.value.summary !== undefined && parsed.value.summary !== '') advisory.summary = parsed.value.summary;
  return advisory;
}

/** Advisories for the given IDs: details for the first `MAX_DETAILS` (by ID), bare entries for the rest. */
export async function fetchAdvisories(ids: string[], deps: SourceDeps): Promise<Map<string, Advisory | null>> {
  const unique = [...new Set(ids)].sort();
  const out = new Map<string, Advisory | null>();
  const detailed = unique.slice(0, MAX_DETAILS);
  const fetched = await mapPool(detailed, MAX_IN_FLIGHT, (id) => fetchAdvisory(id, deps), () => deps.signal?.aborted === true);
  detailed.forEach((id, i) => {
    const result = fetched[i];
    // `null` means withdrawn; `undefined` means the lookup never started because the budget ran out.
    out.set(id, result === undefined ? { id, severity: 'unknown', url: advisoryUrl(id) } : result);
  });
  for (const id of unique.slice(MAX_DETAILS)) out.set(id, { id, severity: 'unknown', url: advisoryUrl(id) });
  return out;
}
