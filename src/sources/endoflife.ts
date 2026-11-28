import { z } from 'zod';
import type { NodeCycle, Result } from '../core/types.js';
import { readJson, request, statusError } from './http.js';
import type { SourceDeps, SourceError } from './http.js';

export const ENDOFLIFE_URL = 'https://endoflife.date/api/v1/products/nodejs';

const EolValue = z.union([z.string(), z.boolean()]).nullable().optional();

// Current API (v1): releases[] with `name`, `releaseDate`, `eolFrom`.
const V1 = z.object({
  result: z.object({
    releases: z.array(z.object({ name: z.string(), releaseDate: z.string(), eolFrom: EolValue })),
  }),
});

// Legacy API: a bare array with `cycle`, `releaseDate`, `eol`.
const Legacy = z.array(z.object({ cycle: z.string(), releaseDate: z.string(), eol: EolValue }));

const toEol = (value: string | boolean | null | undefined): string | false => (typeof value === 'string' ? value : false);

export async function fetchNodeCycles(deps: SourceDeps): Promise<Result<NodeCycle[], SourceError>> {
  const res = await request(ENDOFLIFE_URL, deps, { headers: { Accept: 'application/json' } });
  if (!res.ok) return res;
  if (!res.value.ok) return statusError(res.value);
  const body = await readJson(res.value, z.unknown());
  if (!body.ok) return body;
  const v1 = V1.safeParse(body.value);
  if (v1.success) {
    return { ok: true, value: v1.data.result.releases.map((r) => ({ cycle: r.name, eol: toEol(r.eolFrom), released: r.releaseDate })) };
  }
  const legacy = Legacy.safeParse(body.value);
  if (legacy.success) {
    return { ok: true, value: legacy.data.map((r) => ({ cycle: r.cycle, eol: toEol(r.eol), released: r.releaseDate })) };
  }
  return { ok: false, error: { kind: 'invalid', message: 'The response had an unexpected shape.' } };
}
