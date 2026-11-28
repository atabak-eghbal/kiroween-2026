/** Record and replay of raw HTTP exchanges, used by `scripts/record-evidence.ts` and by the fetcher tests. */

export type RecordedExchange = {
  request: { method: string; url: string; body?: unknown };
  response: { status: number; headers: Record<string, string>; body: unknown };
};

export type HttpFixture = { recordedAt: string; exchanges: RecordedExchange[] };

// Only headers the sources read. Request headers (including Authorization) are never recorded.
const KEPT_HEADERS = ['content-type', 'retry-after', 'x-ratelimit-limit', 'x-ratelimit-remaining', 'x-ratelimit-reset'];

const parseMaybeJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};
const serializeBody = (body: unknown): string => (typeof body === 'string' ? body : JSON.stringify(body));

/** Wraps a real fetch and appends every exchange to `sink`. */
export function recordingFetch(real: typeof fetch, sink: RecordedExchange[]): typeof fetch {
  return async (input, init) => {
    const response = await real(input, init);
    const text = await response.clone().text();
    const headers: Record<string, string> = {};
    for (const name of KEPT_HEADERS) {
      const value = response.headers.get(name);
      if (value !== null) headers[name] = value;
    }
    const exchange: RecordedExchange = {
      request: { method: init?.method ?? 'GET', url: String(input) },
      response: { status: response.status, headers, body: parseMaybeJson(text) },
    };
    if (typeof init?.body === 'string') exchange.request.body = parseMaybeJson(init.body);
    sink.push(exchange);
    return response;
  };
}

export type Call = { method: string; url: string; headers: Record<string, string>; body?: unknown };
export type FakeHttp = { fetch: typeof fetch; calls: Call[] };

/** A fetch driven by a handler. It honors `init.signal`, so timeouts and the collection budget can be tested. */
export function fakeFetch(handler: (call: Call) => Response | Promise<Response>): FakeHttp {
  const calls: Call[] = [];
  const fake: typeof fetch = async (input, init) => {
    const call: Call = {
      method: init?.method ?? 'GET',
      url: String(input),
      headers: { ...((init?.headers as Record<string, string> | undefined) ?? {}) },
    };
    if (typeof init?.body === 'string') call.body = parseMaybeJson(init.body);
    calls.push(call);
    const signal = init?.signal;
    if (signal?.aborted === true) throw new DOMException('aborted', 'AbortError');
    const pending = Promise.resolve(handler(call));
    if (signal === undefined || signal === null) return pending;
    return Promise.race([
      pending,
      new Promise<never>((_, reject) => signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')), { once: true })),
    ]);
  };
  return { fetch: fake, calls };
}

/** A fetch that answers from recorded exchanges and refuses (throws) anything that was not recorded. */
export function replayFetch(exchanges: RecordedExchange[]): FakeHttp {
  return fakeFetch((call) => {
    const body = call.body === undefined ? undefined : JSON.stringify(call.body);
    const hit = exchanges.find(
      (e) =>
        e.request.method === call.method &&
        e.request.url === call.url &&
        (e.request.body === undefined ? body === undefined : JSON.stringify(e.request.body) === body),
    );
    if (hit === undefined) throw new TypeError(`No recorded response for ${call.method} ${call.url}`);
    return new Response(serializeBody(hit.response.body), { status: hit.response.status, headers: hit.response.headers });
  });
}

export const jsonResponse = (body: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
