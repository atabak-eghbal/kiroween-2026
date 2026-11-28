import { ENGINE_VERSION } from '../src/core/version.ts';

export async function GET(): Promise<Response> {
  return Response.json({ ok: true, engine: ENGINE_VERSION });
}
