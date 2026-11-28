import type { z } from 'zod';
import type { Result } from '../core/types.js';

export const USER_AGENT = 'seance-autopsy';
export const REQUEST_TIMEOUT_MS = 10_000;

export type SourceErrorKind = 'not-found' | 'rate-limited' | 'timeout' | 'network' | 'http' | 'invalid';

/** A data source failed. Always a value, never a throw (tech.md, error handling). */
export type SourceError = {
  kind: SourceErrorKind;
  message: string;
  status?: number;
  /** ISO time when a rate limit lifts, when the source says so. */
  resetAt?: string;
};

export type SourceDeps = {
  /** Injected so tests replay recorded responses and never touch the network. */
  fetch: typeof fetch;
  token?: string;
  now: Date;
  /** Overall collection budget (Requirement 2.8): aborts every request still in flight when it fires. */
  signal?: AbortSignal;
};

export type RequestOptions = {
  method?: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: string;
};

const fail = (kind: SourceErrorKind, message: string, status?: number): Result<never, SourceError> => ({
  ok: false,
  error: status === undefined ? { kind, message } : { kind, message, status },
});

/**
 * One HTTP request with the 10 s timeout and the descriptive User-Agent. Non-2xx responses are returned as-is so each
 * source can map statuses itself; only transport failures become errors.
 */
export async function request(url: string, deps: SourceDeps, options: RequestOptions = {}): Promise<Result<Response, SourceError>> {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const signal = deps.signal === undefined ? timeout : AbortSignal.any([timeout, deps.signal]);
  try {
    const init: RequestInit = {
      method: options.method ?? 'GET',
      headers: { 'User-Agent': USER_AGENT, ...options.headers },
      signal,
    };
    if (options.body !== undefined) init.body = options.body;
    return { ok: true, value: await deps.fetch(url, init) };
  } catch {
    // Never forward the thrown message: it may contain the URL or headers.
    return signal.aborted ? fail('timeout', 'The request timed out.') : fail('network', 'The request failed.');
  }
}

/** Reads and validates a JSON body. Validator output stays internal; callers get a plain sentence. */
export async function readJson<S extends z.ZodType>(response: Response, schema: S): Promise<Result<z.infer<S>, SourceError>> {
  let json: unknown;
  try {
    json = await response.json();
  } catch {
    return fail('invalid', 'The response was not valid JSON.', response.status);
  }
  const parsed = schema.safeParse(json);
  return parsed.success ? { ok: true, value: parsed.data } : fail('invalid', 'The response had an unexpected shape.', response.status);
}

export function statusError(response: Response): Result<never, SourceError> {
  return fail('http', `The source answered with HTTP ${response.status}.`, response.status);
}
