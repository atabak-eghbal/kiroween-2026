import * as semver from 'semver';
import { z } from 'zod';
import type { PackageFacts, Result } from '../core/types.js';
import { readJson, request, statusError } from './http.js';
import type { SourceDeps, SourceError } from './http.js';

const REGISTRY = 'https://registry.npmjs.org';

// Only the fields we keep; the rest of a (possibly multi-megabyte) packument is dropped after parsing.
const Packument = z.object({
  'dist-tags': z.object({ latest: z.string().optional() }).optional(),
  versions: z.record(z.string(), z.object({ deprecated: z.unknown().optional() })).optional(),
  time: z.record(z.string(), z.unknown()).optional(),
});

/** `@scope/name` becomes `@scope%2Fname`; any other character that is not URL-safe is escaped. */
export function packumentUrl(name: string): string {
  const encoded = name.startsWith('@') ? `@${encodeURIComponent(name.slice(1))}` : encodeURIComponent(name);
  return `${REGISTRY}/${encoded}`;
}

/** Packument to the facts the engine uses. `null` means the package has no published versions (unpublished). */
export function toPackageFacts(packument: z.infer<typeof Packument>): PackageFacts | null {
  const time = packument.time ?? {};
  const versions: PackageFacts['versions'] = {};
  for (const [version, meta] of Object.entries(packument.versions ?? {})) {
    const published = time[version];
    // A version without a publish date cannot be placed before or after the time of death.
    if (typeof published !== 'string' || Number.isNaN(Date.parse(published)) || semver.valid(version) === null) continue;
    versions[version] =
      typeof meta.deprecated === 'string' && meta.deprecated !== '' ? { published, deprecated: meta.deprecated } : { published };
  }
  const keys = Object.keys(versions);
  if (keys.length === 0) return null;
  const tagged = packument['dist-tags']?.latest;
  // A registry without a `latest` tag is rare; the highest stable version is the closest honest stand-in.
  const latest = tagged !== undefined && tagged in versions ? tagged : (semver.maxSatisfying(keys, '*') ?? semver.rsort([...keys])[0]);
  return latest === undefined ? null : { versions, latest };
}

/** Registry facts for one package. A 404 (or an unpublished package) is `{ missing: true }`, not an error. */
export async function fetchPackageFacts(name: string, deps: SourceDeps): Promise<Result<PackageFacts | { missing: true }, SourceError>> {
  const res = await request(packumentUrl(name), deps, { headers: { Accept: 'application/json' } });
  if (!res.ok) return res;
  if (res.value.status === 404) return { ok: true, value: { missing: true } };
  if (!res.value.ok) return statusError(res.value);
  const body = await readJson(res.value, Packument);
  if (!body.ok) return body;
  const facts = toPackageFacts(body.value);
  return { ok: true, value: facts ?? { missing: true } };
}
