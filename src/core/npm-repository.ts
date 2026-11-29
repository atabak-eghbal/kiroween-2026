import { parseProjectInput } from './project-input.js';
import type { RepoRef, Result } from './types.js';

export type RepositoryDeclaration = {
  ref: RepoRef;
  /** Normalized relative directory inside the repository, `null` for the root. */
  directory: string | null;
};

export type DeclarationError =
  | { code: 'npm_repository_missing' }
  | { code: 'npm_repository_unsupported'; host: string }
  | { code: 'npm_repository_invalid' };

/** Plain messages of the `npm_*` codes (autopsy-core design, error table). Arguments are validated before use. */
export const npmMessages = {
  notFound: (name: string): string => `The public npm registry has no published package named “${name}”.`,
  missing: (name: string): string => `The npm package “${name}” does not list a source repository.`,
  unsupported: (name: string, host: string): string => {
    const label = hostLabel(host);
    return label === host
      ? `The npm package “${name}” lists “${host}” as its source host.`
      : `The npm package “${name}” lists ${label} as its source host.`;
  },
  invalid: (name: string): string => `The npm package “${name}” lists repository information that Séance could not read.`,
  subdirectory: (name: string, directory: string, ref: RepoRef): string =>
    `The npm package “${name}” lists “${directory}” inside “${ref.owner}/${ref.repo}”, and Séance currently examines repository roots.`,
  rootMismatch: (name: string, ref: RepoRef): string =>
    `The root package.json in “${ref.owner}/${ref.repo}” does not identify the npm package “${name}”.`,
  unavailable: (name: string): string => `Séance could not retrieve repository information for “${name}” from the npm registry.`,
} as const;

export function hostLabel(host: string): string {
  const h = host.toLowerCase();
  if (h === 'gitlab.com' || h === 'www.gitlab.com') return 'GitLab';
  if (h === 'bitbucket.org' || h === 'www.bitbucket.org') return 'Bitbucket';
  return host;
}

const SAFE_SEGMENT = /^[A-Za-z0-9._@+~-]+$/;
// eslint-disable-next-line no-control-regex -- rejecting control characters is the point
const CONTROL_OR_BACKSLASH = /[\u0000-\u001f\u007f\\]/;

/** `null` is the root, `undefined` an unusable value, a string the display form of a non-root directory. */
function normalizeDirectory(directory: string): string | null | undefined {
  if (CONTROL_OR_BACKSLASH.test(directory) || directory.startsWith('/')) return undefined;
  if (directory === '' || directory === '.' || directory === './') return null;
  let d = directory.startsWith('./') ? directory.slice(2) : directory;
  d = d.replace(/\/+$/, '');
  if (d === '') return null;
  const segments = d.split('/');
  // Traversal, empty and `.` segments are rejected, as is anything outside the safe display alphabet.
  return segments.every((s) => s !== '.' && s !== '..' && SAFE_SEGMENT.test(s)) ? d : undefined;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Turns one registry `repository` declaration (a string, or an object with `url` and optional `directory`) into a
 * GitHub pair. Strings use the GitHub-only reading of the input grammar, so `morgan` is invalid here rather than a
 * second npm lookup, and a GitLab or Bitbucket address is reported by host.
 */
export function parseRepositoryDeclaration(declaration: unknown): Result<RepositoryDeclaration, DeclarationError> {
  let url: unknown;
  let directory: unknown;
  if (typeof declaration === 'string') url = declaration;
  else if (isRecord(declaration)) ({ url, directory } = declaration);
  else return { ok: false, error: { code: 'npm_repository_invalid' } };

  if (url === undefined || url === null) return { ok: false, error: { code: 'npm_repository_missing' } };
  if (typeof url !== 'string') return { ok: false, error: { code: 'npm_repository_invalid' } };
  if (url.trim() === '') return { ok: false, error: { code: 'npm_repository_missing' } };

  const parsed = parseProjectInput(url);
  if (!parsed.ok) {
    const host = parsed.error.host;
    return parsed.error.code === 'unsupported_host' && host !== undefined
      ? { ok: false, error: { code: 'npm_repository_unsupported', host } }
      : { ok: false, error: { code: 'npm_repository_invalid' } };
  }
  if (parsed.value.kind !== 'github') return { ok: false, error: { code: 'npm_repository_invalid' } };

  let normalized: string | null | undefined = null;
  if (directory !== undefined && directory !== null) {
    normalized = typeof directory === 'string' ? normalizeDirectory(directory) : undefined;
  }
  if (normalized === undefined) return { ok: false, error: { code: 'npm_repository_invalid' } };
  return { ok: true, value: { ref: parsed.value.ref, directory: normalized } };
}
