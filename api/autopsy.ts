import { handleAutopsy } from '../src/handlers/autopsy.js';

export async function GET(request: Request): Promise<Response> {
  const token = process.env.GITHUB_TOKEN;
  return handleAutopsy(request, { fetch, now: new Date(), ...(token ? { token } : {}) });
}
