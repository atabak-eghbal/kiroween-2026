import { z } from 'zod';
import { AutopsySchema } from '../../core/types.js';
import type { Autopsy, Result } from '../../core/types.js';

export type ApiError = { code: string; message: string };

const ErrorBody = z.object({ error: z.object({ code: z.string(), message: z.string() }) });

/** The frontend talks to our own endpoint only, never to a third-party API. */
export async function fetchAutopsy(repo: string, signal: AbortSignal): Promise<Result<Autopsy, ApiError>> {
  let response: Response;
  try {
    // URLSearchParams keeps `+`, `@`, `/` and `%` intact through the query string.
    response = await fetch(`/api/autopsy?${new URLSearchParams({ repo }).toString()}`, { signal });
  } catch {
    return { ok: false, error: { code: 'offline', message: 'Séance could not be reached. Check your connection.' } };
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { ok: false, error: { code: 'unreadable', message: 'The answer from Séance could not be read.' } };
  }
  if (response.ok) {
    const autopsy = AutopsySchema.safeParse(body);
    return autopsy.success ? { ok: true, value: autopsy.data } : { ok: false, error: { code: 'unreadable', message: 'The answer from Séance could not be read.' } };
  }
  const error = ErrorBody.safeParse(body);
  return { ok: false, error: error.success ? error.data.error : { code: 'unreadable', message: 'The answer from Séance could not be read.' } };
}
