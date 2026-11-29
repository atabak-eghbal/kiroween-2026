import * as semver from 'semver';
import { z } from 'zod';
import { npmMessages, parseRepositoryDeclaration } from '../core/npm-repository.js';
import type { PackageFacts, RepoRef, Result } from '../core/types.js';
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

// Full metadata projection for target resolution. Kept apart from `Packument`: it needs `repository`, and a missing
// package is an error here, not a `{ missing: true }` dependency.
const FullMetadata = z.object({
  'dist-tags': z.unknown().optional(),
  versions: z.record(z.string(), z.unknown()).optional(),
  time: z.record(z.string(), z.unknown()).optional(),
  repository: z.unknown().optional(),
});

export type NpmResolveErrorCode =
  | 'npm_not_found'
  | 'npm_unavailable'
  | 'npm_repository_missing'
  | 'npm_repository_unsupported'
  | 'npm_repository_invalid'
  | 'npm_subdirectory';
export type NpmResolveError = { code: NpmResolveErrorCode; message: string; status: 404 | 422 | 503 };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * The repository declaration of the latest manifest when it has one, else the top-level one. Never `homepage`, `bugs`,
 * the scope or the name, and never a URL taken from the metadata.
 */
function selectDeclaration(metadata: z.infer<typeof FullMetadata>): unknown {
  const tags = metadata['dist-tags'];
  const latest = isRecord(tags) && typeof tags.latest === 'string' ? tags.latest : undefined;
  const manifest = latest === undefined ? undefined : metadata.versions?.[latest];
  if (isRecord(manifest) && manifest.repository !== undefined && manifest.repository !== null) return manifest.repository;
  return metadata.repository ?? undefined;
}

/**
 * Resolves an npm package to the GitHub repository it declares, with one registry GET (Requirement 2.14). Root
 * packages only: a declared sub-directory is reported before GitHub is called (Requirement 2.16).
 */
export async function resolveNpmRepository(name: string, deps: SourceDeps): Promise<Result<RepoRef, NpmResolveError>> {
  const unavailable: NpmResolveError = { code: 'npm_unavailable', message: npmMessages.unavailable(name), status: 503 };
  const notFound: NpmResolveError = { code: 'npm_not_found', message: npmMessages.notFound(name), status: 404 };
  const res = await request(packumentUrl(name), deps, { headers: { Accept: 'application/json' } });
  if (!res.ok) return { ok: false, error: unavailable };
  if (res.value.status === 404 || res.value.status === 410) return { ok: false, error: notFound };
  if (!res.value.ok) return { ok: false, error: unavailable };
  const body = await readJson(res.value, FullMetadata);
  if (!body.ok) return { ok: false, error: unavailable };
  const metadata = body.value;
  // An unpublished package still answers 200, with a `time.unpublished` record and no versions.
  if (metadata.time?.unpublished !== undefined || Object.keys(metadata.versions ?? {}).length === 0) return { ok: false, error: notFound };

  const declaration = selectDeclaration(metadata);
  if (declaration === undefined) return { ok: false, error: { code: 'npm_repository_missing', message: npmMessages.missing(name), status: 422 } };
  const parsed = parseRepositoryDeclaration(declaration);
  if (!parsed.ok) {
    const e = parsed.error;
    if (e.code === 'npm_repository_missing') return { ok: false, error: { code: e.code, message: npmMessages.missing(name), status: 422 } };
    if (e.code === 'npm_repository_unsupported') return { ok: false, error: { code: e.code, message: npmMessages.unsupported(name, e.host), status: 422 } };
    return { ok: false, error: { code: 'npm_repository_invalid', message: npmMessages.invalid(name), status: 422 } };
  }
  const { ref, directory } = parsed.value;
  if (directory !== null) {
    return { ok: false, error: { code: 'npm_subdirectory', message: npmMessages.subdirectory(name, directory, ref), status: 422 } };
  }
  return { ok: true, value: ref };
}
