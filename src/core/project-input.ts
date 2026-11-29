import * as semver from 'semver';
import type { RepoRef, Result } from './types.js';

/** What a successful parse identifies. Only the npm case needs a registry lookup to find its repository. */
export type ProjectInput = { kind: 'github'; ref: RepoRef } | { kind: 'npm'; name: string };

export type InputErrorCode = 'invalid_repo' | 'owner_only' | 'unsupported_host' | 'invalid_npm';

/** A rejected input: the 400 code and the exact plain sentence (autopsy-core design, error table). */
export type InputError = { code: InputErrorCode; message: string; owner?: string; host?: string };

export const MAX_INPUT_CHARS = 2048;
export const MAX_NPM_NAME_CHARS = 214;

export const INVALID_INPUT_MESSAGE = 'Enter a GitHub repository or an npm package.';
export const OVERFLOW_MESSAGE = 'The project reference exceeds 2,048 characters.';
export const INVALID_NPM_MESSAGE = 'Séance could not read an npm package name from this input.';
export const ownerOnlyMessage = (owner: string): string => `Séance found the GitHub owner “${owner}” and needs a repository name.`;
export const unsupportedHostMessage = (host: string): string => `Séance cannot read repository links from “${host}”.`;

const GITHUB_HOSTS = new Set(['github.com', 'www.github.com', 'm.github.com']);
const NPM_HOSTS = new Set(['npmjs.com', 'www.npmjs.com', 'npmjs.org', 'www.npmjs.org']);
// Raw registry URLs are npm-shaped input that cannot be read, not a foreign repository host.
const REGISTRY_HOSTS = new Set(['registry.npmjs.org']);

const OWNER = /^[A-Za-z0-9-]{1,39}$/;
const REPO = /^[A-Za-z0-9._-]{1,100}$/;
const NPM_COMPONENT = /^[A-Za-z0-9._-]+$/;
const NPM_UNSCOPED = /^[A-Za-z0-9-][A-Za-z0-9._-]*$/;
const NPM_RESERVED = new Set(['node_modules', 'favicon.ico']);
// A host needs at least one dot, so `localhost` and bare words never become `unsupported_host`.
const HOSTNAME = /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/;
const HOST_LIKE = /\.[a-z]{2,}$/;
// Checked on the raw string, before any URL parser could rewrite `..`, drop controls or reinterpret backslashes.
// eslint-disable-next-line no-control-regex -- rejecting control characters is the point
const FORBIDDEN = /[\s\u0000-\u001f\u007f\\]/;

type Parsed = Result<ProjectInput, InputError>;

const fail = (code: InputErrorCode, extra: Partial<InputError> = {}): Parsed => ({
  ok: false,
  error: {
    code,
    message:
      code === 'invalid_repo'
        ? INVALID_INPUT_MESSAGE
        : code === 'invalid_npm'
          ? INVALID_NPM_MESSAGE
          : code === 'owner_only'
            ? ownerOnlyMessage(extra.owner ?? '')
            : unsupportedHostMessage(extra.host ?? ''),
    ...extra,
  },
});
const invalid = (): Parsed => fail('invalid_repo');
const invalidNpm = (): Parsed => fail('invalid_npm');
const unsupported = (host: string): Parsed => fail('unsupported_host', { host });

/** Result of the shared npm name grammar; also used for the `/p?name=` route. */
export function parseNpmName(name: string): Result<string> {
  const message = INVALID_NPM_MESSAGE;
  if (name.length === 0 || name.length > MAX_NPM_NAME_CHARS) return { ok: false, error: message };
  if (name.startsWith('@')) {
    const slash = name.indexOf('/');
    const scope = name.slice(1, slash === -1 ? undefined : slash);
    const rest = slash === -1 ? '' : name.slice(slash + 1);
    const ok = slash !== -1 && [scope, rest].every((c) => NPM_COMPONENT.test(c) && c !== '.' && c !== '..');
    return ok ? { ok: true, value: name } : { ok: false, error: message };
  }
  if (!NPM_UNSCOPED.test(name) || NPM_RESERVED.has(name.toLowerCase())) return { ok: false, error: message };
  return { ok: true, value: name };
}

/** The canonical npm package-page URL: what the browser sends to the API for an npm project. */
export const npmPackageUrl = (name: string): string => `https://www.npmjs.com/package/${name}`;

function githubPath(path: string, deeper: boolean): Parsed {
  const cut = path.search(/[?#]/);
  const segments = (cut === -1 ? path : path.slice(0, cut)).split('/');
  const owner = segments[0] ?? '';
  if (!OWNER.test(owner)) return invalid();
  // A profile link such as github.com/orgs/expressjs names an owner, not a repository.
  if (deeper && owner.toLowerCase() === 'orgs') {
    const org = segments[1] ?? '';
    return OWNER.test(org) ? fail('owner_only', { owner: org }) : invalid();
  }
  if (segments.length === 1 || (segments.length === 2 && segments[1] === '')) return fail('owner_only', { owner });
  const segment = segments[1] ?? '';
  const repo = segment.replace(/\.git$/i, '');
  if (!REPO.test(repo) || repo === '.' || repo === '..' || /\.git$/i.test(repo)) return invalid();
  const rest = segments.slice(2);
  // Clone transports carry exactly the pair; only browser links and bare pairs may continue into the tree.
  if (!deeper && !(rest.length === 0 || (rest.length === 1 && rest[0] === ''))) return invalid();
  return { ok: true, value: { kind: 'github', ref: { owner, repo } } };
}

function decodeOnce(segment: string): string | null {
  if (!segment.includes('%')) return segment;
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

function npmPage(path: string): Parsed {
  const cut = path.search(/[?#]/);
  const clean = cut === -1 ? path : path.slice(0, cut);
  if (!clean.startsWith('/package/')) return invalidNpm();
  const segments = clean.slice('/package/'.length).split('/');
  const first = decodeOnce(segments[0] ?? '');
  if (first === null || first === '') return invalidNpm();
  let name = first;
  let used = 1;
  if (first.startsWith('@') && !first.includes('/')) {
    const second = decodeOnce(segments[1] ?? '');
    if (second === null || second === '') return invalidNpm();
    name = `${first}/${second}`;
    used = 2;
  }
  // The identity is decoded exactly once: a double-encoded name still contains `%` and fails the grammar.
  const checked = parseNpmName(name);
  if (!checked.ok) return invalidNpm();
  const rest = segments.slice(used);
  const trailing = rest[rest.length - 1] === '' ? rest.slice(0, -1) : rest;
  const versionOk = trailing.length === 2 && trailing[0] === 'v' && semver.valid(trailing[1] ?? '') !== null;
  if (trailing.length !== 0 && !versionOk) return invalidNpm();
  return { ok: true, value: { kind: 'npm', name: checked.value } };
}

const SCHEMES: Record<string, 'web' | 'clone'> = { http: 'web', https: 'web', 'git+https': 'clone', git: 'clone', ssh: 'clone', 'git+ssh': 'clone' };

function fromUrl(scheme: string, afterScheme: string): Parsed {
  const kind = SCHEMES[scheme];
  if (kind === undefined) return invalid();
  const split = /^([^/?#]*)([\s\S]*)$/.exec(afterScheme);
  const authority = split?.[1] ?? '';
  const rest = split?.[2] ?? '';
  let host = authority;
  if (authority.includes('@')) {
    // The only userinfo accepted is the SSH `git@`; anything else could hide the real host.
    const ssh = scheme === 'ssh' || scheme === 'git+ssh';
    if (!ssh || !authority.startsWith('git@') || authority.indexOf('@') !== 3) return invalid();
    host = authority.slice(4);
  } else if (scheme === 'ssh' || scheme === 'git+ssh') {
    return invalid();
  }
  if (host.includes(':')) return invalid();
  host = host.toLowerCase();
  if (GITHUB_HOSTS.has(host)) return githubPath(rest.startsWith('/') ? rest.slice(1) : '', kind === 'web');
  if ((NPM_HOSTS.has(host) || REGISTRY_HOSTS.has(host)) && kind === 'web') return NPM_HOSTS.has(host) ? npmPage(rest) : invalidNpm();
  return HOSTNAME.test(host) ? unsupported(host) : invalid();
}

function bare(input: string): Parsed {
  const split = /^([^/?#]*)([\s\S]*)$/.exec(input);
  const first = split?.[1] ?? '';
  const rest = split?.[2] ?? '';
  const lower = first.toLowerCase();
  const knownHost = GITHUB_HOSTS.has(lower) || NPM_HOSTS.has(lower) || REGISTRY_HOSTS.has(lower);
  // A known host with nothing after it is an incomplete link, never an npm package called `github.com`.
  if (knownHost && (rest === '' || rest === '/')) return invalid();
  if (GITHUB_HOSTS.has(lower)) return githubPath(rest.startsWith('/') ? rest.slice(1) : '', true);
  if (NPM_HOSTS.has(lower)) return npmPage(rest);
  if (REGISTRY_HOSTS.has(lower)) return invalidNpm();
  if (input.startsWith('@')) {
    const scoped = parseNpmName(input);
    return scoped.ok ? { ok: true, value: { kind: 'npm', name: scoped.value } } : invalidNpm();
  }
  if (rest.startsWith('/')) {
    if (HOSTNAME.test(lower) && HOST_LIKE.test(lower)) return unsupported(lower);
    return githubPath(input, true);
  }
  const name = parseNpmName(input);
  return name.ok ? { ok: true, value: { kind: 'npm', name: name.value } } : invalidNpm();
}

/**
 * Classifies pasted input as a GitHub repository or an npm package (autopsy-core design, "Input contract").
 * Explicit hosts and transports are recognized before shorthand, and once a form is recognized an error in that form
 * ends classification. Pure: no lookups; the npm case is resolved to a repository later, in `src/sources`.
 */
export function parseProjectInput(input: string): Parsed {
  const text = input.trim();
  if (text.length === 0) return invalid();
  if (text.length > MAX_INPUT_CHARS) return fail('invalid_repo', { message: OVERFLOW_MESSAGE });
  if (FORBIDDEN.test(text)) return invalid();

  const url = /^([A-Za-z][A-Za-z0-9+.-]*):\/\/([\s\S]*)$/.exec(text);
  if (url !== null) return fromUrl((url[1] ?? '').toLowerCase(), url[2] ?? '');

  // SCP-style clone syntax: git@github.com:owner/repo
  const scp = /^([^@:/?#]+)@([^:/?#@]+):([\s\S]*)$/.exec(text);
  if (scp !== null) {
    if (scp[1] !== 'git') return invalid();
    const host = (scp[2] ?? '').toLowerCase();
    if (GITHUB_HOSTS.has(host)) return githubPath(scp[3] ?? '', false);
    return HOSTNAME.test(host) ? unsupported(host) : invalid();
  }

  if (text.includes(':')) {
    // `github:owner/repo` and the registry shorthands; any other colon (port, drive letter) is not a project.
    const shorthand = /^([A-Za-z]+):([\s\S]*)$/.exec(text);
    const prefix = shorthand?.[1]?.toLowerCase();
    if (prefix === 'github') return githubPath(shorthand?.[2] ?? '', false);
    if (prefix === 'gitlab') return unsupported('gitlab.com');
    if (prefix === 'bitbucket') return unsupported('bitbucket.org');
    return invalid();
  }

  return bare(text);
}
