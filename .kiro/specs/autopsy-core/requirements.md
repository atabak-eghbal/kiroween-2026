# Requirements: autopsy-core

## Introduction
The first vertical slice of Séance: a user pastes a GitHub repository URL for a JavaScript/TypeScript project and
receives a death certificate built from public evidence (GitHub, npm registry, OSV.dev, endoflife.date). This spec
covers evidence collection, the pure diagnosis engine, the `/api/autopsy` endpoint, recorded snapshots, the
certificate page and the first deployment. The revival kit is a later spec (`revival-kit`).

## Requirement 1: Repository reference parsing
**User story:** As a user, I want to paste a GitHub URL in any common form, so that I don't have to reformat it.

#### Acceptance criteria
1. WHEN the user submits `owner/repo`, `github.com/owner/repo`, `https://github.com/owner/repo`, a URL with a
   `.git` suffix, a trailing slash, or a deeper path (`/tree/main/src`), THE SYSTEM SHALL normalize it to the
   reference `owner/repo`.
2. WHEN the input is not a GitHub repository reference, THE SYSTEM SHALL reject it with the message
   "Paste a GitHub repository URL, like github.com/owner/repo." and SHALL NOT call any data source.
3. THE SYSTEM SHALL treat owner and repository names case-insensitively for caching and display them as GitHub
   returns them.

## Requirement 2: Evidence collection
**User story:** As a user, I want Séance to gather the facts about a repository automatically, so that I don't spend
an afternoon clicking through GitHub, npm and advisories.

#### Acceptance criteria
1. WHEN an autopsy starts, THE SYSTEM SHALL fetch repository metadata, the last commit on the default branch, the
   file tree and `package.json` from GitHub.
2. WHEN `package.json` is found, THE SYSTEM SHALL fetch registry data for each dependency in `dependencies` and
   `devDependencies`, production dependencies first, up to 150 dependencies.
3. WHEN more than 150 dependencies are declared, THE SYSTEM SHALL analyze the first 150 and mark the autopsy as
   truncated with the number skipped.
4. WHEN era-resolved versions are known, THE SYSTEM SHALL query OSV.dev for known vulnerabilities of those versions.
5. THE SYSTEM SHALL fetch Node.js release-cycle end-of-life dates from endoflife.date.
6. WHEN the repository does not exist or is private, THE SYSTEM SHALL respond "This repository is private or does
   not exist." with HTTP 404.
7. WHEN the repository has no root `package.json`, THE SYSTEM SHALL respond "Séance only examines npm projects for
   now: no package.json at the repository root." with HTTP 422.
8. WHEN the npm registry, OSV.dev or endoflife.date fails or times out, THE SYSTEM SHALL return a partial autopsy
   that marks the affected sections as unknown, with HTTP 200.
9. WHEN GitHub rate-limits the request, THE SYSTEM SHALL respond with HTTP 503 and a plain message that includes
   when to retry.

## Requirement 3: Era-resolved dependency versions
**User story:** As a user, I want each dependency resolved to the version the repository would have installed on the
day it died, so that the diagnosis reflects the code as it was, not today's registry.

#### Acceptance criteria
1. THE SYSTEM SHALL resolve each dependency to the highest version that satisfies its declared range and was
   published on or before the time of death.
2. WHEN no satisfying version was published by the time of death, THE SYSTEM SHALL resolve to the lowest
   satisfying version and flag it as published after death.
3. WHEN the range is `*`, `latest` or empty, THE SYSTEM SHALL treat it as any non-prerelease version.
4. WHEN the specifier is a git URL, tarball URL, `file:`, `link:` or `workspace:` specifier, THE SYSTEM SHALL mark
   the dependency unresolved with the reason and SHALL NOT fetch registry data for it.
5. THE SYSTEM SHALL exclude prerelease versions unless the declared range itself contains a prerelease.

## Requirement 4: Causes of death
**User story:** As a user, I want a ranked list of what killed the repository, each backed by evidence, so that I can
judge how hard a revival will be.

#### Acceptance criteria
1. WHEN the declared Node.js target (from `engines.node`, `.nvmrc` or the `node_js` list in `.travis.yml`) maps to a
   release cycle whose end-of-life date is on or before today, THE SYSTEM SHALL report a `runtime-eol` finding.
2. WHEN an era-resolved version is deprecated, THE SYSTEM SHALL report a `deprecated-dependency` finding that
   quotes the deprecation message; WHEN the package's latest version is also deprecated, the finding SHALL be
   critical.
3. WHEN a dependency returns 404 from the registry, THE SYSTEM SHALL report a critical `missing-dependency` finding.
4. WHEN the latest major version of a dependency is ahead of its era-resolved major version, THE SYSTEM SHALL report
   a `majors-behind` finding with the number of majors (minor severity for 1-2, major for 3 or more).
5. WHEN OSV.dev reports vulnerabilities for an era-resolved version, THE SYSTEM SHALL report a
   `vulnerable-dependency` finding with each advisory ID, summary and link.
6. WHEN the tree contains `.travis.yml` and no `.github/workflows/` files, THE SYSTEM SHALL report a `dead-ci`
   finding noting that travis-ci.org shut down in 2021.
7. WHEN the tree contains no `package-lock.json`, `yarn.lock`, `pnpm-lock.yaml` or `npm-shrinkwrap.json`, THE SYSTEM
   SHALL report a `no-lockfile` finding.
8. WHEN `package.json` has no `test` script or the npm default placeholder, THE SYSTEM SHALL report a `no-tests`
   finding.
9. THE SYSTEM SHALL attach to every finding at least one evidence item with a source name and URL.
10. THE SYSTEM SHALL order findings by severity (critical, major, minor), then by kind, then by package name.

## Requirement 5: Revivability score and verdict
**User story:** As a user, I want one number and a verdict with a visible breakdown, so that I can decide quickly and
trust how the number was reached.

#### Acceptance criteria
1. THE SYSTEM SHALL compute a revivability score from 0 to 100 using the published formula in the design, and SHALL
   show each deduction next to the finding that caused it.
2. THE SYSTEM SHALL map the score to a verdict: 75-100 "Sleeping", 45-74 "Dead", 15-44 "Long dead",
   0-14 "Fossilized".
3. WHEN a section is unknown because a source failed, THE SYSTEM SHALL say the score may be optimistic.

## Requirement 6: Autopsy API
**User story:** As a frontend developer, I want one endpoint that returns the full autopsy, so that the page and future
clients (kit generator, MCP server) share one source of truth.

#### Acceptance criteria
1. WHEN `GET /api/autopsy?repo=<reference>` is called, THE SYSTEM SHALL return the autopsy as JSON that validates
   against the `Autopsy` schema.
2. THE SYSTEM SHALL send `Cache-Control: public, s-maxage=86400, stale-while-revalidate=604800` on successful
   responses.
3. THE SYSTEM SHALL include the engine version and the evidence fetch time in every autopsy.
4. THE SYSTEM SHALL produce identical autopsies for identical evidence and the same "now" date.

## Requirement 7: Recorded snapshots
**User story:** As a judge opening the site, I want to see a complete autopsy immediately, even if public APIs are slow.

#### Acceptance criteria
1. THE SYSTEM SHALL provide a script that records all evidence for a repository into `fixtures/evidence/`.
2. THE SYSTEM SHALL bundle at least three recorded snapshots and render them with no network calls.
3. WHEN the landing page loads, THE SYSTEM SHALL show a featured recorded autopsy labelled "Recorded autopsy,
   evidence fetched on <date>".

## Requirement 8: Death certificate page
**User story:** As a user, I want a readable, shareable certificate, so that I can send the diagnosis to my team.

#### Acceptance criteria
1. THE SYSTEM SHALL serve the certificate at `/r/<owner>/<repo>` and run the autopsy when the page is opened directly.
2. THE SYSTEM SHALL show, above the fold at 1280 px: the repository name, time of death with age, verdict, score and
   the top three causes of death.
3. WHILE the autopsy runs, THE SYSTEM SHALL show which sources have responded.
4. WHEN the API returns an error, THE SYSTEM SHALL keep the input on screen and show the plain message in a banner.
5. THE SYSTEM SHALL render correctly at 1440, 1280 and 400 px with no horizontal scroll and full keyboard access.

## Requirement 9: Deployment
**User story:** As the team, we want a public URL from day 2, so that every later change is testable where judges
will test it.

#### Acceptance criteria
1. THE SYSTEM SHALL deploy to Vercel from the `main` branch, with `GITHUB_TOKEN` set as an environment variable.
2. THE SYSTEM SHALL expose `GET /api/health` returning `{ "ok": true, "engine": "<version>" }`.
