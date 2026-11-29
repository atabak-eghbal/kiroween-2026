import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { parseProjectInput } from '../core/project-input.js';
import { npmNameArb } from '../core/test-arbitraries.js';
import { AutopsySchema } from '../core/types.js';
import { fakeFetch, jsonResponse } from '../sources/http-fixture.js';
import type { Call, FakeHttp } from '../sources/http-fixture.js';
import { CACHE_CONTROL, handleAutopsy } from './autopsy.js';

const NOW = new Date('2024-01-01T00:00:00Z');
const b64 = (text: string): string => btoa(text);
const query = (repo: string) => new Request(`https://seance.test/api/autopsy?${new URLSearchParams({ repo }).toString()}`);
type ErrorBody = { error: { code: string; message: string } };
const errorOf = async (response: Response): Promise<ErrorBody['error']> => ((await response.json()) as ErrorBody).error;

const packument = (over: Record<string, unknown> = {}) => ({
  name: 'morgan',
  'dist-tags': { latest: '1.0.0' },
  versions: { '1.0.0': {} },
  time: { '1.0.0': '2019-01-01T00:00:00.000Z' },
  repository: { url: 'git+https://github.com/octo/lib.git' },
  ...over,
});

type Options = { registry?: (call: Call) => Response | Promise<Response>; rootName?: string | null; github?: (call: Call) => Response | undefined };

/** The registry answers `morgan` and `@acme/core`; GitHub has one healthy repository, octo/lib. */
function world(options: Options = {}): FakeHttp {
  const rootName = options.rootName === undefined ? 'morgan' : options.rootName;
  return fakeFetch((call) => {
    const { pathname } = new URL(call.url);
    if (call.url.startsWith('https://api.github.com')) {
      const custom = options.github?.(call);
      if (custom !== undefined) return custom;
      if (pathname === '/repos/octo/lib') return jsonResponse({ name: 'lib', owner: { login: 'octo' }, default_branch: 'main', archived: false, private: false, stargazers_count: 1, forks_count: 0, open_issues_count: 0, license: null, html_url: 'https://github.com/octo/lib' });
      if (pathname.endsWith('/commits')) return jsonResponse([{ sha: 'abc', html_url: 'https://github.com/octo/lib/commit/abc', commit: { committer: { date: '2020-01-01T00:00:00Z' } } }]);
      if (pathname.includes('/git/trees/')) return jsonResponse({ tree: [{ path: 'package.json', type: 'blob' }], truncated: false });
      if (pathname.endsWith('/contents/package.json')) {
        const pkg = { ...(rootName === null ? {} : { name: rootName }), scripts: { test: 'jest' }, dependencies: { dep: '^1.0.0' } };
        return jsonResponse({ type: 'file', encoding: 'base64', content: b64(JSON.stringify(pkg)) });
      }
    }
    if (call.url === 'https://registry.npmjs.org/dep') return jsonResponse({ 'dist-tags': { latest: '1.0.0' }, versions: { '1.0.0': {} }, time: { '1.0.0': '2019-01-01T00:00:00.000Z' } });
    if (call.url === 'https://registry.npmjs.org/morgan' || call.url === 'https://registry.npmjs.org/@acme%2Fcore') return (options.registry ?? (() => jsonResponse(packument())))(call);
    if (call.url.endsWith('/v1/querybatch')) return jsonResponse({ results: [{}] });
    if (call.url.startsWith('https://endoflife.date')) return jsonResponse({ result: { releases: [{ name: '12', releaseDate: '2019-04-23', eolFrom: '2022-04-30' }] } });
    return jsonResponse({ message: 'Not Found' }, 404);
  });
}
const run = (http: FakeHttp, repo: string, extra = {}) => handleAutopsy(query(repo), { fetch: http.fetch, now: NOW, ...extra });
const githubCalls = (http: FakeHttp): number => http.calls.filter((c) => c.url.startsWith('https://api.github.com')).length;

describe('npm input resolves to the declared repository', () => {
  it.each([
    ['github shorthand', 'github:octo/lib'],
    ['bare pair', 'octo/lib'],
    ['git url object', { url: 'git+https://github.com/octo/lib.git' }],
  ])('%s: one extra registry GET, then the same collection', async (_name, repository) => {
    const http = world({ registry: () => jsonResponse(packument({ repository })) });
    const response = await run(http, 'morgan');
    expect(response.status).toBe(200);
    expect(AutopsySchema.parse(await response.json()).repo.owner).toBe('octo');
    expect(http.calls[0]).toMatchObject({ method: 'GET', url: 'https://registry.npmjs.org/morgan' });
    expect(http.calls[0]?.headers.Accept).toBe('application/json');
    expect(http.calls[0]?.headers.Authorization).toBeUndefined();
  });

  it('sends no GitHub token to the registry, and requests scoped names as @scope%2Fname', async () => {
    const http = world({ rootName: '@acme/core' });
    const response = await run(http, 'npmjs.org/package/%40acme%2Fcore/v/1.2.3', { token: 'secret-token' });
    expect(response.status).toBe(200);
    expect(http.calls[0]?.url).toBe('https://registry.npmjs.org/@acme%2Fcore');
    expect(http.calls.filter((c) => c.headers.Authorization !== undefined).every((c) => new URL(c.url).host === 'api.github.com')).toBe(true);
    expect(http.calls[0]?.headers.Authorization).toBeUndefined();
  });

  it('prefers the latest manifest repository over the top-level one', async () => {
    const http = world({ registry: () => jsonResponse(packument({ versions: { '1.0.0': { repository: 'octo/lib' } }, repository: 'someone/else' })) });
    expect((await run(http, 'morgan')).status).toBe(200);
    expect(http.calls.some((c) => c.url.includes('/repos/someone/else'))).toBe(false);
  });

  it('falls back to the top-level declaration when the latest manifest has none', async () => {
    const http = world({ registry: () => jsonResponse(packument({ versions: { '1.0.0': {} }, repository: 'octo/lib' })) });
    expect((await run(http, 'morgan')).status).toBe(200);
  });

  it('treats the latest declaration as a unit: an unusable one is not replaced by the top-level one', async () => {
    const http = world({ registry: () => jsonResponse(packument({ versions: { '1.0.0': { repository: { url: 42 } } }, repository: 'octo/lib' })) });
    const response = await run(http, 'morgan');
    expect(response.status).toBe(422);
    expect((await errorOf(response)).code).toBe('npm_repository_invalid');
  });

  it('never guesses from homepage, bugs or the name', async () => {
    const http = world({ registry: () => jsonResponse(packument({ repository: undefined, homepage: 'https://github.com/octo/lib', bugs: { url: 'https://github.com/octo/lib/issues' } })) });
    const response = await run(http, 'morgan');
    expect((await errorOf(response)).code).toBe('npm_repository_missing');
    expect(githubCalls(http)).toBe(0);
  });

  it('a GitHub tree link or a direct GitHub pair adds zero registry requests for resolution', async () => {
    const http = world();
    await run(http, 'https://github.com/octo/lib/tree/feature/x');
    expect(http.calls.some((c) => c.url === 'https://registry.npmjs.org/morgan')).toBe(false);
    expect(http.calls[0]?.url.startsWith('https://api.github.com')).toBe(true);
  });

  it('keeps the outer query intact (percent signs survive transport)', async () => {
    const http = world({ rootName: '@acme/core' });
    const response = await run(http, 'npmjs.com/package/%40acme%2Fcore');
    expect(response.status).toBe(200);
  });
});

describe('error table for npm input', () => {
  const cases: [string, Options, number, string, string][] = [
    ['unpublished 404', { registry: () => jsonResponse({}, 404) }, 404, 'npm_not_found', 'The public npm registry has no published package named “morgan”.'],
    ['410 gone', { registry: () => jsonResponse({}, 410) }, 404, 'npm_not_found', 'The public npm registry has no published package named “morgan”.'],
    ['unpublished record', { registry: () => jsonResponse({ name: 'morgan', time: { created: 'x', unpublished: { time: 'y' } } }) }, 404, 'npm_not_found', 'The public npm registry has no published package named “morgan”.'],
    ['429', { registry: () => jsonResponse({}, 429) }, 503, 'npm_unavailable', 'Séance could not retrieve repository information for “morgan” from the npm registry.'],
    ['500', { registry: () => jsonResponse({}, 500) }, 503, 'npm_unavailable', 'Séance could not retrieve repository information for “morgan” from the npm registry.'],
    ['invalid JSON', { registry: () => new Response('<html>') }, 503, 'npm_unavailable', 'Séance could not retrieve repository information for “morgan” from the npm registry.'],
    ['network error', { registry: () => { throw new TypeError('reset'); } }, 503, 'npm_unavailable', 'Séance could not retrieve repository information for “morgan” from the npm registry.'],
    ['not an object', { registry: () => jsonResponse([1]) }, 503, 'npm_unavailable', 'Séance could not retrieve repository information for “morgan” from the npm registry.'],
    ['no repository', { registry: () => jsonResponse(packument({ repository: undefined })) }, 422, 'npm_repository_missing', 'The npm package “morgan” does not list a source repository.'],
    ['blank repository', { registry: () => jsonResponse(packument({ repository: '  ' })) }, 422, 'npm_repository_missing', 'The npm package “morgan” does not list a source repository.'],
    ['gitlab', { registry: () => jsonResponse(packument({ repository: 'gitlab:team/lib' })) }, 422, 'npm_repository_unsupported', 'The npm package “morgan” lists GitLab as its source host.'],
    ['bitbucket ssh', { registry: () => jsonResponse(packument({ repository: 'git@bitbucket.org:team/lib.git' })) }, 422, 'npm_repository_unsupported', 'The npm package “morgan” lists Bitbucket as its source host.'],
    ['other host', { registry: () => jsonResponse(packument({ repository: 'https://git.example.com/a/b' })) }, 422, 'npm_repository_unsupported', 'The npm package “morgan” lists “git.example.com” as its source host.'],
    ['url not a string', { registry: () => jsonResponse(packument({ repository: { url: 42 } })) }, 422, 'npm_repository_invalid', 'The npm package “morgan” lists repository information that Séance could not read.'],
    ['traversal directory', { registry: () => jsonResponse(packument({ repository: { url: 'octo/lib', directory: '../core' } })) }, 422, 'npm_repository_invalid', 'The npm package “morgan” lists repository information that Séance could not read.'],
    ['latest manifest directory', { registry: () => jsonResponse(packument({ versions: { '1.0.0': { repository: { url: 'git://github.com/acme/tools.git', directory: 'packages/core' } } } })) }, 422, 'npm_subdirectory', 'The npm package “morgan” lists “packages/core” inside “acme/tools”, and Séance currently examines repository roots.'],
  ];

  it.each(cases)('%s stops before GitHub with the specified status, code and message', async (_name, options, status, code, message) => {
    const http = world(options);
    const response = await run(http, 'morgan');
    expect(response.status).toBe(status);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await errorOf(response)).toEqual({ code, message });
    expect(githubCalls(http)).toBe(0);
    expect(http.calls).toHaveLength(1);
  });

  it('root directory spellings read the root', async () => {
    for (const directory of ['', '.', './']) {
      const http = world({ registry: () => jsonResponse(packument({ repository: { url: 'octo/lib', directory } })) });
      expect((await run(http, 'morgan')).status, directory).toBe(200);
    }
  });

  it.each([['workspace-tools'], [null]])('root manifest named %j for a requested package: 422 npm_root_mismatch before dependency analysis', async (rootName) => {
    const http = world({ rootName, registry: () => jsonResponse(packument()) });
    const response = await run(http, 'morgan');
    expect(response.status).toBe(422);
    expect(await errorOf(response)).toEqual({ code: 'npm_root_mismatch', message: 'The root package.json in “octo/lib” does not identify the npm package “morgan”.' });
    expect(http.calls.some((c) => c.url === 'https://registry.npmjs.org/dep' || c.url.includes('osv.dev') || c.url.includes('endoflife'))).toBe(false);
  });

  it('a direct GitHub submission does not check the root name', async () => {
    const http = world({ rootName: 'workspace-tools' });
    expect((await run(http, 'octo/lib')).status).toBe(200);
  });

  it('GitHub private and missing repositories give the same 404 for the same pair', async () => {
    const missing = await run(world({ github: (c) => (new URL(c.url).pathname === '/repos/octo/lib' ? jsonResponse({}, 404) : undefined) }), 'octo/lib');
    const priv = await run(world({ github: (c) => (new URL(c.url).pathname === '/repos/octo/lib' ? jsonResponse({ name: 'lib', owner: { login: 'octo' }, default_branch: 'main', archived: false, private: true, stargazers_count: 0, forks_count: 0, open_issues_count: 0, html_url: 'https://github.com/octo/lib' }) : undefined) }), 'octo/lib');
    expect(missing.status).toBe(404);
    expect(await errorOf(missing)).toEqual(await errorOf(priv));
    expect(await errorOf(await run(world({ github: (c) => (new URL(c.url).pathname === '/repos/octo/lib' ? jsonResponse({}, 404) : undefined) }), 'octo/lib'))).toEqual({
      code: 'not_found',
      message: 'The GitHub repository “octo/lib” is private or does not exist.',
    });
  });

  it('root contents 404, malformed JSON, or a matching manifest', async () => {
    const noPkg = await run(world({ github: (c) => (c.url.includes('/contents/package.json') ? jsonResponse({}, 404) : undefined) }), 'morgan');
    expect(noPkg.status).toBe(422);
    expect((await errorOf(noPkg)).code).toBe('no_package_json');
    const bad = await run(world({ github: (c) => (c.url.includes('/contents/package.json') ? jsonResponse({ type: 'file', encoding: 'base64', content: b64('{') }) : undefined) }), 'morgan');
    expect((await errorOf(bad)).code).toBe('invalid_package_json');
    expect((await run(world(), 'morgan')).status).toBe(200);
  });

  it('syntax errors name their code and never reach a source', async () => {
    const table: [string, number, string][] = [
      ['github.com/expressjs', 400, 'owner_only'],
      ['github.com/orgs/expressjs', 400, 'owner_only'],
      ['expressjs/', 400, 'owner_only'],
      ['https://gitlab.com/o/r', 400, 'unsupported_host'],
      ['https://github.com.example.org/o/r', 400, 'unsupported_host'],
      ['@scope', 400, 'invalid_npm'],
      ['npmjs.com/package/%40a%252Fb', 400, 'invalid_npm'],
      ['git clone https://github.com/o/r', 400, 'invalid_repo'],
      ['x'.repeat(2049), 400, 'invalid_repo'],
    ];
    for (const [input, status, code] of table) {
      const http = world();
      const response = await run(http, input);
      expect(response.status, input).toBe(status);
      expect((await errorOf(response)).code, input).toBe(code);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(http.calls, input).toHaveLength(0);
    }
    const overflow = await errorOf(await run(world(), 'x'.repeat(2049)));
    expect(overflow.message).toBe('The project reference exceeds 2,048 characters.');
  });

  it('a bare `expressjs` starts npm resolution', async () => {
    const http = world({ registry: () => jsonResponse({}, 404) });
    await run(http, 'expressjs');
    expect(http.calls[0]?.url).toBe('https://registry.npmjs.org/expressjs');
  });
});

describe('properties of the npm path', () => {
  // Property 2 (API half), validates 1.2, 6.6: the API and the classifier agree, and nothing is fetched.
  it('Property 2: input outside both grammars gets the classifier code and zero source calls', async () => {
    const invalid = fc.oneof(
      fc.constantFrom('', '   ', 'git clone x', 'o/.git', 'o/..', 'a\nb', 'https://user@github.com/o/r', 'github.com/o%2Fr/x', 'github.com/expressjs', 'https://gitlab.com/o/r', '@scope', 'npmjs.com/search?q=x'),
      npmNameArb.map((n) => `${n}@latest`),
      fc.string({ minLength: 2049, maxLength: 2100, unit: fc.constantFrom('a', '/') }),
    );
    await fc.assert(
      fc.asyncProperty(invalid, async (input) => {
        const expected = parseProjectInput(input);
        const http = world();
        const response = await run(http, input);
        expect(response.status).toBe(400);
        expect(expected.ok).toBe(false);
        expect((await errorOf(response)).code).toBe(!expected.ok ? expected.error.code : '');
        expect(http.calls).toHaveLength(0);
      }),
      { numRuns: 200 },
    );
  });

  // Property 16, validates 2.14, 6.1, 6.4
  it('Property 16: an npm alias and its direct GitHub pair give identical JSON; the only extra request is the registry GET', async () => {
    const declarations = fc.constantFrom('github:octo/lib', 'octo/lib', { url: 'git+https://github.com/octo/lib.git' }, { type: 'git', url: 'git://github.com/octo/lib', directory: '' }, 'https://github.com/octo/lib/tree/main');
    const spellings = fc.constantFrom('morgan', 'npmjs.com/package/morgan', 'https://www.npmjs.com/package/morgan/v/1.0.0?x=1');
    await fc.assert(
      fc.asyncProperty(declarations, spellings, async (repository, spelling) => {
        const direct = world();
        const viaNpm = world({ registry: () => jsonResponse(packument({ repository })) });
        const a = await run(direct, 'octo/lib');
        const b = await run(viaNpm, spelling);
        expect(await b.text()).toBe(await a.text());
        expect(b.headers.get('cache-control')).toBe(CACHE_CONTROL);
        expect(viaNpm.calls.slice(1).map((c) => c.url)).toEqual(direct.calls.map((c) => c.url));
        expect(viaNpm.calls[0]?.url).toBe('https://registry.npmjs.org/morgan');
      }),
      { numRuns: 200 },
    );
  });

  // Property 17, validates 2.6-2.8, 2.15, 2.16, 6.5
  it('Property 17: every resolution failure ends the trace before GitHub', async () => {
    const failing = fc.constantFrom(...cases17());
    await fc.assert(
      fc.asyncProperty(failing, async ([registry, status, code]) => {
        const http = world({ registry });
        const response = await run(http, 'morgan');
        expect(response.status).toBe(status);
        expect((await errorOf(response)).code).toBe(code);
        expect(githubCalls(http)).toBe(0);
      }),
      { numRuns: 200 },
    );
  });
});

function cases17(): [(call: Call) => Response, number, string][] {
  return [
    [() => jsonResponse({}, 404), 404, 'npm_not_found'],
    [() => jsonResponse({}, 429), 503, 'npm_unavailable'],
    [() => jsonResponse(packument({ repository: 'gitlab:a/b' })), 422, 'npm_repository_unsupported'],
    [() => jsonResponse(packument({ repository: { url: 'octo/lib', directory: 'packages/x' } })), 422, 'npm_subdirectory'],
    [() => jsonResponse(packument({ repository: undefined })), 422, 'npm_repository_missing'],
  ];
}

describe('Property 18: one deadline', () => {
  const delayed = (ms: number, response: () => Response) => () => new Promise<Response>((resolve) => setTimeout(() => resolve(response()), ms));
  const hang = () => new Promise<Response>(() => undefined);

  it('expiry during required resolution gives 503 npm_unavailable and no GitHub call', async () => {
    const http = world({ registry: hang });
    const response = await run(http, 'morgan', { budgetMs: 60 });
    expect(response.status).toBe(503);
    expect((await errorOf(response)).code).toBe('npm_unavailable');
    expect(githubCalls(http)).toBe(0);
  });

  it('time spent resolving npm shrinks the budget left for optional evidence, which then goes unknown with 200', async () => {
    const http = world({ registry: delayed(80, () => jsonResponse(packument())) });
    const hangDep = fakeFetch((call) => (call.url === 'https://registry.npmjs.org/dep' ? hang() : http.fetch(call.url, { method: call.method, headers: call.headers, signal: undefined })));
    const started = Date.now();
    const response = await run(hangDep, 'morgan', { budgetMs: 200 });
    const elapsed = Date.now() - started;
    expect(response.status).toBe(200);
    const body = AutopsySchema.parse(await response.json());
    expect(body.dependencies.map((d) => d.status)).toEqual(['unknown']);
    expect(body.unknownSections).toContain('packages');
    // One deadline: had the budget restarted after resolution, this would take about 80 + 200 ms.
    expect(elapsed).toBeLessThan(260);
  });

  it('the same GitHub delays fit the budget for a direct request but not after a slow registry lookup', async () => {
    // GitHub takes about 50 ms per sequential step (three steps); the budget is 220 ms.
    const github = (options: Options = {}) => {
      const inner = world(options);
      return fakeFetch(async (call) => {
        if (call.url.startsWith('https://api.github.com')) await new Promise((r) => setTimeout(r, 50));
        return inner.fetch(call.url, { method: call.method, headers: call.headers });
      });
    };
    const direct = await run(github(), 'octo/lib', { budgetMs: 220 });
    expect(direct.status).toBe(200);
    const viaNpm = await run(github({ registry: delayed(150, () => jsonResponse(packument())) }), 'morgan', { budgetMs: 220 });
    expect(viaNpm.status).toBe(503);
    expect((await errorOf(viaNpm)).code).toBe('github_unavailable');
  });
});
