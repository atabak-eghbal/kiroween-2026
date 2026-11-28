import { handleBadge } from '../src/handlers/badge.js';

export async function GET(request: Request): Promise<Response> {
  const token = process.env.GITHUB_TOKEN;
  return handleBadge(request, { fetch, now: new Date(), ...(token ? { token } : {}) });
}
