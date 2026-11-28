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
   file tree and `package.json` from GitHub, and WHEN the tree contains `.nvmrc` or `.travis.yml` at the root, THE
   SYSTEM SHALL also fetch that file.
2. WHEN `package.json` is found, THE SYSTEM SHALL fetch registry data for each dependency in `dependencies` and
   `devDependencies`, production dependencies first, up to 150 dependencies. A name declared in both groups counts
   once, as a production dependency.
3. WHEN more than 150 dependencies are declared, THE SYSTEM SHALL analyze the first 150 (production dependencies
   first, each group sorted by name) and mark the autopsy as truncated with the number skipped.
4. WHEN era-resolved versions are known, THE SYSTEM SHALL query OSV.dev for known vulnerabilities of those versions.
5. THE SYSTEM SHALL fetch Node.js release-cycle end-of-life dates from endoflife.date.
6. WHEN the repository does not exist or is private, THE SYSTEM SHALL respond "This repository is private or does
   not exist." with HTTP 404.
7. WHEN the repository has no root `package.json`, THE SYSTEM SHALL respond "Séance only examines npm projects for
   now: no package.json at the repository root." with HTTP 422.
8. WHEN the npm registry, OSV.dev or endoflife.date fails or times out, OR the overall collection time budget
   (40 seconds) runs out before every dependency is fetched, THE SYSTEM SHALL return a partial autopsy that marks
   the affected sections or dependencies as unknown, with HTTP 200.
9. WHEN GitHub rate-limits the request, THE SYSTEM SHALL respond with HTTP 503 and a plain message that includes
   when to retry.
10. WHEN the root `package.json` is not valid JSON, THE SYSTEM SHALL respond "package.json at the repository root
    is not valid JSON." with HTTP 422.
11. WHEN GitHub fails or times out for any reason other than rate limiting or a missing repository, THE SYSTEM
    SHALL respond "GitHub did not respond. Try again in a minute." with HTTP 503.
12. WHEN the repository has no commits, THE SYSTEM SHALL respond "This repository has no commits, so there is no
    time of death." with HTTP 422.
13. WHEN the repository has a root `package-lock.json` (lockfile version 1, 2 or 3) or a root `yarn.lock` in the
    Yarn 1 (classic) format, THE SYSTEM SHALL fetch it at the last commit and record the locked version of each
    direct dependency in the evidence. For a repository with a root `pnpm-lock.yaml`, or a `yarn.lock` in another
    format, THE SYSTEM SHALL record no locked versions. WHEN the lockfile cannot be fetched or parsed, THE SYSTEM
    SHALL mark the lockfile unknown and continue with estimated versions, with HTTP 200. The lockfile fetch SHALL
    share the 40-second collection budget (criterion 8). Evidence snapshots recorded before this field existed
    remain valid.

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
6. WHEN the evidence holds a locked version for a direct dependency that resolves from the registry, THE SYSTEM SHALL
   use that locked version instead of the era-resolved estimate, for the findings and for the OSV.dev queries.
   WHEN there is no lock entry for the dependency, or no usable lockfile, THE SYSTEM SHALL use the era-resolved
   estimate (criteria 1 and 2).
7. THE SYSTEM SHALL record for every resolved dependency whether its version is `locked` or `estimated`
   (`versionSource`), and SHALL show that label in the dependency table of the certificate and in the revival kit.
8. THE SYSTEM SHALL cite, in the evidence of `vulnerable-dependency`, `deprecated-dependency` and `majors-behind`
   findings, the version analyzed and its source: the lockfile with a link to it at the last commit, or the estimate
   with the declared range.

## Requirement 4: Causes of death
**User story:** As a user, I want a ranked list of what killed the repository, each backed by evidence, so that I can
judge how hard a revival will be.

#### Acceptance criteria
1. WHEN the declared Node.js target excludes every currently supported Node.js release line, THE SYSTEM SHALL report a
   `runtime-eol` finding. The target excludes them when `engines.node` is a range that no supported release cycle
   satisfies, or `.nvmrc` pins an end-of-life version, or every `node_js` entry of `.travis.yml` is end of life.
   Versions below Node.js 4 (Node.js 0.x and io.js 1-3) count as end of life: endoflife.date does not list them and
   they reached end of life by 2016, so they need no cycle lookup, and an `engines.node` range that allows no version
   from Node.js 4 on is reported even when the endoflife.date data is unknown. The evidence SHALL name the declared
   target and link `https://endoflife.date/nodejs`. An `engines.node` range that allows every version (`*`, `>=0`)
   declares no target.
   1a. WHEN `engines.node` allows at least one supported release line but its minimum version is end of life (for
   example `>=0.6.0`), THE SYSTEM SHALL report a minor `obsolete-node-floor` finding instead, with one plain sentence
   ("The declared minimum, Node 0.6, reached end of life long ago; current Node still satisfies the range.") and
   evidence naming the declared range and linking `https://endoflife.date/nodejs`. `runtime-eol` and
   `obsolete-node-floor` SHALL NOT both be reported.
2. WHEN an era-resolved version is deprecated, THE SYSTEM SHALL report a `deprecated-dependency` finding that
   quotes the deprecation message; WHEN the package's latest version is also deprecated, the finding SHALL be
   critical, otherwise major.
3. WHEN a dependency returns 404 from the registry, THE SYSTEM SHALL report a critical `missing-dependency` finding.
4. WHEN the latest major version of a dependency is ahead of its era-resolved major version, THE SYSTEM SHALL report
   a `majors-behind` finding with the number of majors (minor severity for 1-2, major for 3 or more).
5. WHEN OSV.dev reports vulnerabilities for an era-resolved version, THE SYSTEM SHALL report a
   `vulnerable-dependency` finding with each advisory ID and link, and the summary when OSV.dev details were fetched
   for it.
6. WHEN the complete tree contains `.travis.yml` and no `.github/workflows/` files, THE SYSTEM SHALL report a
   `dead-ci` finding noting that travis-ci.org shut down in 2021.
7. WHEN the complete tree contains no `package-lock.json`, `yarn.lock`, `pnpm-lock.yaml` or `npm-shrinkwrap.json`,
   THE SYSTEM SHALL report a `no-lockfile` finding.
8. WHEN `package.json` has no `test` script or the npm default placeholder, THE SYSTEM SHALL report a `no-tests`
   finding.
9. THE SYSTEM SHALL attach to every finding at least one evidence item with a source name and URL.
10. THE SYSTEM SHALL order findings by severity (critical, major, minor), then by kind, then by package name,
    comparing kind and package name by plain code-unit order.
11. THE SYSTEM SHALL assign severities as follows: `runtime-eol` major; `missing-dependency` critical;
    `deprecated-dependency` per criterion 2; `majors-behind` per criterion 4; `vulnerable-dependency` critical for
    a critical advisory, minor when every advisory is low, otherwise major; `obsolete-node-floor`, `dead-ci`,
    `no-lockfile` and `no-tests` minor.
12. WHEN the file tree is truncated, THE SYSTEM SHALL NOT report `dead-ci` or `no-lockfile`, and SHALL list the
    tree as an unknown section.
13. THE SYSTEM SHALL report in the autopsy the package manager of the repository as `packageManager`
    (`'npm' | 'yarn' | 'pnpm'`), detected from the file paths of the evidence tree: a root-level `pnpm-lock.yaml`
    means pnpm, otherwise a root-level `yarn.lock` means yarn, otherwise npm.

## Requirement 5: Revivability score and verdict
**User story:** As a user, I want one number and a verdict with a visible breakdown, so that I can decide quickly and
trust how the number was reached.

#### Acceptance criteria
1. THE SYSTEM SHALL compute a revivability score from 0 to 100 using the published formula in the design, SHALL
   show each deduction next to the finding that caused it, and SHALL show the age penalty as its own line.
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
5. WHEN a request fails, THE SYSTEM SHALL return JSON `{ "error": { "code", "message" } }` with the plain message
   from this document, SHALL NOT cache it, and SHALL NOT respond with HTTP 500 for any failure of a data source.
6. WHEN the `repo` parameter is missing or is not a valid reference, THE SYSTEM SHALL respond with the Requirement
   1.2 message and HTTP 400.
7. THE SYSTEM SHALL report in the autopsy the last commit it examined (`commit`: SHA and URL), so that a revival kit
   can name the exact source it was generated from. A SHA that is not 7 to 64 hexadecimal characters is not reported.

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
3. WHILE the autopsy runs, THE SYSTEM SHALL show the sources being consulted and, once the response arrives,
   mark them complete. The page SHALL NOT claim per-source progress that the single API call cannot report.
4. WHEN the API returns an error, THE SYSTEM SHALL keep the input on screen and show the plain message in a banner.
5. THE SYSTEM SHALL render correctly at 1440, 1280 and 400 px with no horizontal scroll and full keyboard access.

## Requirement 9: Deployment
**User story:** As the team, we want a public URL from day 2, so that every later change is testable where judges
will test it.

#### Acceptance criteria
1. THE SYSTEM SHALL deploy to Vercel from the `main` branch, with `GITHUB_TOKEN` set as an environment variable.
2. THE SYSTEM SHALL expose `GET /api/health` returning `{ "ok": true, "engine": "<version>" }`.
