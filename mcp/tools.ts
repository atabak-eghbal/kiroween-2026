import { z } from 'zod';
import { buildKit } from '../src/core/kit/build-kit.js';
import { isSafeKitPath } from '../src/core/kit/paths.js';
import { MAX_INPUT_CHARS, parseProjectInput } from '../src/core/project-input.js';
import { AutopsySchema } from '../src/core/types.js';
import type { Autopsy, Result } from '../src/core/types.js';
import { summarize } from './summary.js';

export const DEFAULT_API_BASE = 'https://kiroween-2026-five.vercel.app';
export const API_TIMEOUT_MS = 50_000;
export const USER_AGENT = 'seance-mcp';

export const ToolInput = z.object({ repo: z.string().min(1).max(MAX_INPUT_CHARS) });
export type ToolInput = z.infer<typeof ToolInput>;

export type ToolDeps = { fetch: typeof fetch; baseUrl: string; timeoutMs?: number };
export type ToolResult = { content: { type: 'text'; text: string }[]; isError?: true };

/** What `seance_revival_kit` returns as JSON text. */
export const KitOutput = z.object({
  repo: z.string(),
  note: z.string(),
  files: z.array(z.object({ path: z.string().refine(isSafeKitPath), content: z.string() })).min(1),
});
export type KitOutput = z.infer<typeof KitOutput>;

const ErrorBody = z.object({ error: z.object({ message: z.string() }) });
const UNREADABLE = 'The answer from the autopsy service could not be read.';
const UNREACHABLE = 'Séance could not reach the autopsy service. Try again in a minute.';
export const KIT_NOTE = 'Nothing was written to disk. Place these files in the root of the dead repository only if and where the user decides.';

const failure = (text: string): ToolResult => ({ content: [{ type: 'text', text }], isError: true });

/** Classifies the input, asks the public API and validates the answer. Never throws. */
export async function loadAutopsy(args: unknown, deps: ToolDeps): Promise<Result<Autopsy>> {
  const input = ToolInput.safeParse(args);
  if (!input.success) return { ok: false, error: 'Provide repo as a GitHub repository or an npm package.' };
  const parsed = parseProjectInput(input.data.repo);
  if (!parsed.ok) return { ok: false, error: parsed.error.message };

  let response: Response;
  try {
    const url = `${deps.baseUrl}/api/autopsy?${new URLSearchParams({ repo: input.data.repo.trim() }).toString()}`;
    response = await deps.fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: AbortSignal.timeout(deps.timeoutMs ?? API_TIMEOUT_MS),
    });
  } catch {
    return { ok: false, error: UNREACHABLE };
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { ok: false, error: UNREADABLE };
  }
  if (!response.ok) {
    const error = ErrorBody.safeParse(body);
    return { ok: false, error: error.success ? error.data.error.message : UNREADABLE };
  }
  const autopsy = AutopsySchema.safeParse(body);
  return autopsy.success ? { ok: true, value: autopsy.data } : { ok: false, error: UNREADABLE };
}

export async function seanceAutopsy(args: unknown, deps: ToolDeps): Promise<ToolResult> {
  const loaded = await loadAutopsy(args, deps);
  if (!loaded.ok) return failure(loaded.error);
  return { content: [{ type: 'text', text: summarize(loaded.value) }, { type: 'text', text: JSON.stringify(loaded.value) }] };
}

export async function seanceRevivalKit(args: unknown, deps: ToolDeps): Promise<ToolResult> {
  const loaded = await loadAutopsy(args, deps);
  if (!loaded.ok) return failure(loaded.error);
  const autopsy = loaded.value;
  const kit = buildKit(autopsy);
  const output = KitOutput.safeParse({
    repo: `${autopsy.repo.owner}/${autopsy.repo.name}`,
    note: KIT_NOTE,
    files: Object.entries(kit).map(([path, content]) => ({ path, content })),
  });
  if (!output.success) return failure('The revival kit failed its safety check, so no files are returned.');
  return { content: [{ type: 'text', text: JSON.stringify(output.data) }] };
}
