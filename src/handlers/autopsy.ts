import { z } from 'zod';
import { diagnose } from '../core/diagnose.js';
import { INVALID_REPO_MESSAGE, parseRepoRef } from '../core/repo-ref.js';
import { collect } from '../sources/collect.js';
import type { CollectDeps } from '../sources/collect.js';

export const CACHE_CONTROL = 'public, s-maxage=86400, stale-while-revalidate=604800';

const Query = z.object({ repo: z.string().min(1).max(300) });

export type ErrorCode = 'invalid_repo' | 'not_found' | 'no_package_json' | 'invalid_package_json' | 'no_commits' | 'rate_limited' | 'github_unavailable' | 'internal';

function errorResponse(code: ErrorCode, message: string, status: number): Response {
  // Errors are never cached (Requirement 6.5).
  return Response.json({ error: { code, message } }, { status, headers: { 'Cache-Control': 'no-store' } });
}

/**
 * GET /api/autopsy?repo=owner/name. The Vercel entry point in `api/autopsy.ts` stays thin and supplies the real
 * fetch, token and clock; tests supply recorded responses.
 */
export async function handleAutopsy(request: Request, deps: CollectDeps): Promise<Response> {
  try {
    const query = Query.safeParse({ repo: new URL(request.url).searchParams.get('repo') ?? '' });
    const ref = query.success ? parseRepoRef(query.data.repo) : null;
    if (ref === null || !ref.ok) return errorResponse('invalid_repo', INVALID_REPO_MESSAGE, 400);

    const evidence = await collect(ref.value, deps);
    if (!evidence.ok) return errorResponse(evidence.error.code, evidence.error.message, evidence.error.status);

    return Response.json(diagnose(evidence.value, deps.now), { headers: { 'Cache-Control': CACHE_CONTROL } });
  } catch {
    // A bug on our side, not a data-source failure: those are all handled above.
    return errorResponse('internal', 'Something went wrong on our side. Try again in a minute.', 500);
  }
}
