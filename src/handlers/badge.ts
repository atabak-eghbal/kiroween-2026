import { z } from 'zod';
import { renderBadge, unknownBadge } from '../core/badge.js';
import { diagnose } from '../core/diagnose.js';
import { parseRepoRef } from '../core/repo-ref.js';
import { collect } from '../sources/collect.js';
import type { CollectDeps } from '../sources/collect.js';
import { CACHE_CONTROL } from './autopsy.js';

/** A failed data lookup is cached briefly, so a README does not hammer us while a repository is missing or GitHub is down. */
export const ERROR_CACHE_CONTROL = 'public, s-maxage=300';

const Query = z.object({ repo: z.string().min(1).max(300) });

function svgResponse(body: string, status: number, cacheControl: string): Response {
  return new Response(body, { status, headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': cacheControl } });
}

/**
 * GET /api/badge?repo=owner/name (Requirement 10). Runs the same collector and `diagnose` as `/api/autopsy` and
 * always answers with an SVG, so a README never shows a broken image. The Vercel entry point in `api/badge.ts`
 * supplies the real fetch, token and clock; tests supply recorded responses.
 */
export async function handleBadge(request: Request, deps: CollectDeps): Promise<Response> {
  try {
    const query = Query.safeParse({ repo: new URL(request.url).searchParams.get('repo') ?? '' });
    const ref = query.success ? parseRepoRef(query.data.repo) : null;
    if (ref === null || !ref.ok) return svgResponse(unknownBadge(), 400, 'no-store');

    const evidence = await collect(ref.value, deps);
    if (!evidence.ok) return svgResponse(unknownBadge(), evidence.error.status, ERROR_CACHE_CONTROL);

    const autopsy = diagnose(evidence.value, deps.now);
    return svgResponse(renderBadge(autopsy.score, autopsy.verdict), 200, CACHE_CONTROL);
  } catch {
    // A bug on our side, not a data-source failure: those are all handled above.
    return svgResponse(unknownBadge(), 500, 'no-store');
  }
}
