import { z } from 'zod';
import { diagnose } from '../core/diagnose.js';
import { INVALID_INPUT_MESSAGE, parseProjectInput } from '../core/project-input.js';
import type { InputErrorCode } from '../core/project-input.js';
import { collectProject } from '../sources/collect.js';
import type { CollectDeps, CollectErrorCode } from '../sources/collect.js';

export const CACHE_CONTROL = 'public, s-maxage=86400, stale-while-revalidate=604800';

// Length is judged by the classifier (2,048 characters), so the form and the API share one limit.
const Query = z.object({ repo: z.string() });

export type ErrorCode = InputErrorCode | CollectErrorCode | 'internal';

function errorResponse(code: ErrorCode, message: string, status: number): Response {
  // Errors are never cached (Requirement 6.5).
  return Response.json({ error: { code, message } }, { status, headers: { 'Cache-Control': 'no-store' } });
}

/**
 * GET /api/autopsy?repo=<GitHub repository or npm package>. The Vercel entry point in `api/autopsy.ts` stays thin and supplies the real
 * fetch, token and clock; tests supply recorded responses.
 */
export async function handleAutopsy(request: Request, deps: CollectDeps): Promise<Response> {
  try {
    const query = Query.safeParse({ repo: new URL(request.url).searchParams.get('repo') ?? '' });
    if (!query.success) return errorResponse('invalid_repo', INVALID_INPUT_MESSAGE, 400);
    const input = parseProjectInput(query.data.repo);
    if (!input.ok) return errorResponse(input.error.code, input.error.message, 400);

    const evidence = await collectProject(input.value, deps);
    if (!evidence.ok) return errorResponse(evidence.error.code, evidence.error.message, evidence.error.status);

    return Response.json(diagnose(evidence.value, deps.now), { headers: { 'Cache-Control': CACHE_CONTROL } });
  } catch {
    // A bug on our side, not a data-source failure: those are all handled above.
    return errorResponse('internal', 'Something went wrong on our side. Try again in a minute.', 500);
  }
}
