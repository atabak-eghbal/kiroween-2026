---
inclusion: always
---

# Tech stack and conventions

## Stack
- **Language**: TypeScript, `strict: true`, ES modules. Node.js 24 LTS.
- **Package manager**: npm (commit `package-lock.json`).
- **Frontend**: Vite + React + React Router; Tailwind CSS v4. No component library; small hand-written components.
- **API**: Vercel Functions in `api/` using Web-standard handlers (`export async function GET(request: Request)`).
- **Validation**: zod for every external API response and every API request parameter.
- **Versions**: the `semver` package for all range and version logic. Never parse versions by hand.
- **Tests**: Vitest; fast-check for property-based tests; Playwright for a small end-to-end smoke suite (later spec).
- **Hosting**: Vercel Hobby (free). Public URL from day 2. Deploys from the `main` branch.

## Architecture rules
- `src/core/` is **pure**: no network, no clock, no randomness, no environment access. It takes an `Evidence`
  snapshot plus an explicit "now" date and returns an `Autopsy`. All diagnosis logic lives here.
- `src/sources/` fetches evidence. Every fetcher takes an injected `fetch` function so tests can use recorded
  responses. Fetchers validate responses with zod and return typed results or a typed `SourceError`.
- `api/` handlers are thin: parse and validate input, call the evidence collector, call `diagnose`, return JSON.
- The frontend never calls third-party APIs directly; it calls our `/api/*` endpoints only, or renders bundled
  recorded snapshots.

## Error handling
- No uncaught throws across module boundaries. Fetchers return `Result`-style values (`{ ok: true, value }` or
  `{ ok: false, error }`).
- A failed source produces a partial autopsy with that section marked `unknown`, never a 500.
- User-facing errors are plain sentences ("This repository is private or does not exist."), never raw validator output.

## Limits and safety
- Analyze at most 150 dependencies per autopsy (production dependencies first); set `truncated: true` beyond that.
- Concurrency for registry fetches: at most 8 in flight.
- Every external request has a timeout (10 s) and a descriptive `User-Agent` (`seance-autopsy`), no personal data.
- API responses send `Cache-Control: public, s-maxage=86400, stale-while-revalidate=604800`.
- Secrets only from environment variables (`GITHUB_TOKEN`); never log them; list names in `.env.example`.

## Code style
- Relative imports always use the `.js` extension (`import { x } from './era.js'`), even for `.ts`/`.tsx` files.
  Vercel compiles `api/` to JavaScript without rewriting specifiers, so a `.ts` import crashes the function at
  runtime (seen as a 500 on `/api/health`).
- Small modules, named exports, no default exports except React route components.
- Functions that can be pure are pure. Dates are ISO 8601 strings in data, `Date` objects only at the edges.
- Comments explain why, not what.
- Commands: `npm run dev`, `npm run build`, `npm run typecheck`, `npm run lint`, `npm test`.
