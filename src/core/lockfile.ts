import * as semver from 'semver';
import { z } from 'zod';
import type { LockfileName } from './types.js';

export type DeclaredDep = { name: string; range: string };

/** What each parser returns: locked version by direct dependency name, or null when the text is not a supported lockfile. */
export type LockedVersions = Record<string, string> | null;

const NpmLock = z.object({
  lockfileVersion: z.number().optional(),
  // lockfile v2 and v3: keyed by install path (`node_modules/<name>`)
  packages: z.record(z.string(), z.object({ version: z.string().optional() })).optional(),
  // lockfile v1, and the legacy mirror in v2: keyed by name
  dependencies: z.record(z.string(), z.object({ version: z.string().optional() })).optional(),
});

const keep = (out: Record<string, string>, name: string, version: string | undefined): void => {
  // Git, tarball and file: entries carry a URL instead of a version; they are not registry versions.
  if (version !== undefined && semver.valid(version) !== null) out[name] = version;
};

/** `package-lock.json`, lockfile versions 1, 2 and 3. */
export function parsePackageLock(text: string, declared: readonly DeclaredDep[]): LockedVersions {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return null;
  }
  const parsed = NpmLock.safeParse(json);
  if (!parsed.success) return null;
  const { lockfileVersion, packages, dependencies } = parsed.data;
  if (lockfileVersion === undefined && packages === undefined && dependencies === undefined) return null;

  const out: Record<string, string> = {};
  for (const { name } of declared) {
    keep(out, name, packages?.[`node_modules/${name}`]?.version ?? dependencies?.[name]?.version);
  }
  return out;
}

const unquote = (s: string): string => (s.length >= 2 && s.startsWith('"') && s.endsWith('"') ? s.slice(1, -1) : s);

/**
 * `yarn.lock` in the Yarn 1 (classic) format: blocks of `name@range, name@range2:` followed by an indented
 * `version "x.y.z"` line. Yarn 2+ files start with `__metadata:` and are not supported.
 */
export function parseYarnLock(text: string, declared: readonly DeclaredDep[]): LockedVersions {
  const byKey = new Map<string, string>();
  let keys: string[] = [];
  let sawHeader = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trimEnd();
    if (/^# yarn lockfile v1\b/.test(line)) sawHeader = true;
    if (line === '' || line.startsWith('#')) continue;
    if (line.startsWith('__metadata:')) return null;
    if (!/^\s/.test(line)) {
      keys = line.endsWith(':') ? line.slice(0, -1).split(',').map((k) => unquote(k.trim())) : [];
      continue;
    }
    const m = /^ {2}version:? "?([^"\s]+)"?$/.exec(line);
    if (m !== null && keys.length > 0) {
      for (const key of keys) byKey.set(key, m[1] as string);
      keys = [];
    }
  }
  if (!sawHeader && byKey.size === 0) return null;

  const out: Record<string, string> = {};
  for (const { name, range } of declared) {
    // Yarn writes an empty specifier as `*`.
    const trimmed = range.trim();
    keep(out, name, byKey.get(`${name}@${trimmed}`) ?? (trimmed === '' ? byKey.get(`${name}@*`) : undefined));
  }
  return out;
}

export function parseLockfile(file: LockfileName, text: string, declared: readonly DeclaredDep[]): LockedVersions {
  return file === 'yarn.lock' ? parseYarnLock(text, declared) : parsePackageLock(text, declared);
}
