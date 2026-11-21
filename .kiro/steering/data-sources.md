---
inclusion: fileMatch
fileMatchPattern: ["src/sources/**", "api/**", "scripts/**"]
---

# Data sources

All sources are free and public. Respect their terms and rate limits; cache aggressively.

## GitHub REST API (`https://api.github.com`)
- Auth: `Authorization: Bearer ${GITHUB_TOKEN}` when set (fine-grained token, public repositories, read-only).
  Without a token the limit is 60 requests/hour per IP; with one it is 5,000/hour.
- Calls per autopsy (keep to these):
  - `GET /repos/{owner}/{repo}`: archived, default_branch, stargazers_count, forks_count, open_issues_count,
    pushed_at, license, private (404 for private or missing).
  - `GET /repos/{owner}/{repo}/commits?sha={default_branch}&per_page=1`: last commit date = time of death.
  - `GET /repos/{owner}/{repo}/git/trees/{default_branch}?recursive=1`: file list (lockfiles, `.travis.yml`,
    `.github/workflows/`, `.nvmrc`, test folders). Handle `truncated: true`.
  - `GET /repos/{owner}/{repo}/contents/package.json?ref={default_branch}`: base64 content.
- Send `Accept: application/vnd.github+json` and `X-GitHub-Api-Version: 2022-11-28`.

## npm registry (`https://registry.npmjs.org/{name}`)
- Full packument: `versions[v].deprecated`, `time[v]` publish dates, `dist-tags.latest`. Scoped names are
  URL-encoded (`@scope%2Fname`).
- Packuments can be several MB: parse once, keep only the fields we need.
- 404 means the package was unpublished or never existed (a finding of its own).

## OSV.dev (`https://api.osv.dev`)
- `POST /v1/querybatch` with `{ "queries": [{ "package": { "name", "ecosystem": "npm" }, "version" }] }`
  returns vulnerability IDs per query; `GET /v1/vulns/{id}` for summary and severity. Batch at most 100 queries.

## endoflife.date (`https://endoflife.date/api/v1/products/nodejs`)
- Release cycles with `eolFrom` (or legacy `eol`) dates. Verify the response shape against a recorded fixture
  before relying on field names.

## Recording
- `scripts/record-evidence.ts owner/repo` writes `fixtures/evidence/<owner>__<repo>.json` with every fetched fact
  and the fetch timestamp, so the app and tests can replay an autopsy with no network.
