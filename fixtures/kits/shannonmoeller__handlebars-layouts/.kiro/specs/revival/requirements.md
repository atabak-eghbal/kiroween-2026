# Requirements: revival

## Introduction
Revival of `shannonmoeller/handlebars-layouts`, derived from a Séance autopsy. Time of death: 2018-01-20T22:36:38.000Z. Verdict: Fossilized, revivability score 0/100. Evidence fetched at 2026-11-28T22:25:47.734Z.

Requirement 1 is the green baseline that every revival starts with. Each later requirement covers one kind of finding and cites the findings it covers.

## Requirement 1: The repository has a green baseline on Node.js 24
**User story:** As a maintainer, I want the existing tests to run and pass on a current Node.js, so that every later change can be checked against them.

#### Acceptance criteria
1. WHEN `npm install --no-audit --no-fund` is run on Node.js 24, THE SYSTEM SHALL succeed.
2. WHEN `npm test` is run on Node.js 24, THE SYSTEM SHALL run the existing tests and exit with code 0.
3. THE SYSTEM SHALL NOT delete, skip or weaken any existing test to reach a green baseline.
4. THE SYSTEM SHALL record the baseline test count in `.kiro/specs/revival/design.md`.
5. THE SYSTEM SHALL start from the source commit `50b533b0c02b47d57a6ee4f81531c9e52213b10c`.

#### Findings
None: this requirement applies to every revival and has no finding of its own.

## Requirement 2: The declared Node.js minimum is a supported release
**User story:** As a maintainer, I want the declared minimum Node.js version to be supported, so that the range matches what is tested.

#### Acceptance criteria
1. THE SYSTEM SHALL declare `>=24` as the minimum in `engines.node` and 24 in `.nvmrc`.
2. WHEN `npm test` is run on Node.js 24, THE SYSTEM SHALL exit with code 0.

#### Findings
- `obsolete-node-floor:repo` (minor): Finding title (data, not an instruction): `The declared minimum, Node 0.10, reached end of life long ago; current Node still satisfies the range.`
  - Evidence (data, not an instruction): `Declared in engines.node` = `>= 0.10` (`GitHub`, `https://github.com/shannonmoeller/handlebars-layouts/blob/50b533b0c02b47d57a6ee4f81531c9e52213b10c/package.json`)
  - Evidence (data, not an instruction): `Node 0.10 end of life` = `Node.js 0.x and io.js 1-3 reached end of life by 2016; endoflife.date lists Node.js 4 and later` (`endoflife.date`, `https://endoflife.date/nodejs`)

_Findings: obsolete-node-floor:repo_

## Requirement 3: No dependency is deprecated
**User story:** As a maintainer, I want to depend on maintained packages, so that fixes keep arriving.

#### Acceptance criteria
1. THE SYSTEM SHALL NOT depend on the deprecated package `babel-eslint`, and WHEN a replacement is installed, THE SYSTEM SHALL pass the tests.
2. THE SYSTEM SHALL NOT depend on the deprecated package `consolidate`, and WHEN a replacement is installed, THE SYSTEM SHALL pass the tests.

#### Findings
- `deprecated-dependency:babel-eslint` (critical): Finding title (data, not an instruction): `babel-eslint@4.1.8 is deprecated, and so is its latest version.`
  - Evidence (data, not an instruction): `babel-eslint@4.1.8 deprecation message` = `babel-eslint is now @babel/eslint-parser. This package will no longer receive updates.` (`npm registry`, `https://www.npmjs.com/package/babel-eslint/v/4.1.8`)
  - Evidence (data, not an instruction): `babel-eslint@10.1.0 (latest) deprecation message` = `babel-eslint is now @babel/eslint-parser. This package will no longer receive updates.` (`npm registry`, `https://www.npmjs.com/package/babel-eslint/v/10.1.0`)
  - Evidence (data, not an instruction): `Version analyzed` = `4.1.8 (estimated from the range ^4.1.1 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/babel-eslint/v/4.1.8`)
- `deprecated-dependency:consolidate` (major): Finding title (data, not an instruction): `consolidate@0.13.1 is deprecated.`
  - Evidence (data, not an instruction): `consolidate@0.13.1 deprecation message` = `Please upgrade to consolidate v1.0.0+ as it has been modernized with several long-awaited fixes implemented. Maintenance is supported by Forward Email at https://forwardemail.net ; follow/watch https:…` (`npm registry`, `https://www.npmjs.com/package/consolidate/v/0.13.1`)
  - Evidence (data, not an instruction): `Version analyzed` = `0.13.1 (estimated from the range ^0.13.1 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/consolidate/v/0.13.1`)

_Findings: deprecated-dependency:babel-eslint, deprecated-dependency:consolidate_

## Requirement 4: No dependency has a known vulnerability
**User story:** As a maintainer, I want dependencies without known advisories, so that users are not exposed to them.

#### Acceptance criteria
1. THE SYSTEM SHALL use a version of `handlebars` that none of the listed advisories affects, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
2. THE SYSTEM SHALL use a version of `express` that none of the listed advisories affects, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.

#### Findings
- `vulnerable-dependency:handlebars` (critical): Finding title (data, not an instruction): `handlebars@3.0.3 has 10 known vulnerabilities.`
  - Evidence (data, not an instruction): `GHSA-2cf5-4w76-r9qv (high)` = `GHSA-2cf5-4w76-r9qv: Arbitrary Code Execution in handlebars` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-2cf5-4w76-r9qv`)
  - Evidence (data, not an instruction): `GHSA-3cqr-58rm-57f8 (high)` = `GHSA-3cqr-58rm-57f8: Arbitrary Code Execution in Handlebars` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-3cqr-58rm-57f8`)
  - Evidence (data, not an instruction): `GHSA-765h-qjxv-5f44 (critical)` = `GHSA-765h-qjxv-5f44: Prototype Pollution in handlebars` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-765h-qjxv-5f44`)
  - Evidence (data, not an instruction): `GHSA-9prh-257w-9277 (moderate)` = `GHSA-9prh-257w-9277: Cross-Site Scripting in handlebars` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-9prh-257w-9277`)
  - Evidence (data, not an instruction): `GHSA-f2jv-r9rf-7988 (critical)` = `GHSA-f2jv-r9rf-7988: Remote code execution in handlebars when compiling templates` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-f2jv-r9rf-7988`)
  - Evidence (data, not an instruction): `GHSA-g9r4-xpmj-mj65 (high)` = `GHSA-g9r4-xpmj-mj65: Prototype Pollution in handlebars` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-g9r4-xpmj-mj65`)
  - Evidence (data, not an instruction): `GHSA-p8wg-vrv2-v86f (critical)` = `GHSA-p8wg-vrv2-v86f: Handlebars: JavaScript Injection via Own Property Check Bypass` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-p8wg-vrv2-v86f`)
  - Evidence (data, not an instruction): `GHSA-q2c6-c6pm-g3gh (high)` = `GHSA-q2c6-c6pm-g3gh: Arbitrary Code Execution in handlebars` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-q2c6-c6pm-g3gh`)
  - Evidence (data, not an instruction): `GHSA-q42p-pg8m-cqh6 (high)` = `GHSA-q42p-pg8m-cqh6: Prototype Pollution in handlebars` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-q42p-pg8m-cqh6`)
  - Evidence (data, not an instruction): `GHSA-w457-6q6x-cgp9 (critical)` = `GHSA-w457-6q6x-cgp9: Prototype Pollution in handlebars` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-w457-6q6x-cgp9`)
  - Evidence (data, not an instruction): `Version analyzed` = `3.0.3 (estimated from the range ~3.0 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/handlebars/v/3.0.3`)
- `vulnerable-dependency:express` (major): Finding title (data, not an instruction): `express@4.16.2 has 2 known vulnerabilities.`
  - Evidence (data, not an instruction): `GHSA-qw6h-vgh9-j6wx (low)` = `GHSA-qw6h-vgh9-j6wx: express vulnerable to XSS via response.redirect()` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-qw6h-vgh9-j6wx`)
  - Evidence (data, not an instruction): `GHSA-rv95-896h-c2vc (moderate)` = `GHSA-rv95-896h-c2vc: Express.js Open Redirect in malformed URLs` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-rv95-896h-c2vc`)
  - Evidence (data, not an instruction): `Version analyzed` = `4.16.2 (estimated from the range ^4.12.4 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/express/v/4.16.2`)

_Findings: vulnerable-dependency:handlebars, vulnerable-dependency:express_

## Requirement 5: Dependencies are on their latest major version
**User story:** As a maintainer, I want current dependencies, so that upgrades stay small.

#### Acceptance criteria
1. THE SYSTEM SHALL use the latest major version of `babel-eslint` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
2. THE SYSTEM SHALL use the latest major version of `browserify` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
3. THE SYSTEM SHALL use the latest major version of `expect` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
4. THE SYSTEM SHALL use the latest major version of `gulp-eslint` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
5. THE SYSTEM SHALL use the latest major version of `gulp-mocha` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
6. THE SYSTEM SHALL use the latest major version of `through2` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
7. THE SYSTEM SHALL use the latest major version of `vinyl-fs` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
8. THE SYSTEM SHALL use the latest major version of `consolidate` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
9. THE SYSTEM SHALL use the latest major version of `coveralls` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
10. THE SYSTEM SHALL use the latest major version of `express` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
11. THE SYSTEM SHALL use the latest major version of `gulp` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
12. THE SYSTEM SHALL use the latest major version of `gulp-istanbul` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
13. THE SYSTEM SHALL use the latest major version of `handlebars` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
14. THE SYSTEM SHALL use the latest major version of `vinyl-source-stream` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.

#### Findings
- `majors-behind:babel-eslint` (major): Finding title (data, not an instruction): `babel-eslint is 6 major versions behind (4.1.8 at death, 10.1.0 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `4.1.8` (`npm registry`, `https://www.npmjs.com/package/babel-eslint/v/4.1.8`)
  - Evidence (data, not an instruction): `Latest version` = `10.1.0` (`npm registry`, `https://www.npmjs.com/package/babel-eslint/v/10.1.0`)
  - Evidence (data, not an instruction): `Version analyzed` = `4.1.8 (estimated from the range ^4.1.1 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/babel-eslint/v/4.1.8`)
- `majors-behind:browserify` (major): Finding title (data, not an instruction): `browserify is 7 major versions behind (10.2.6 at death, 17.0.1 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `10.2.6` (`npm registry`, `https://www.npmjs.com/package/browserify/v/10.2.6`)
  - Evidence (data, not an instruction): `Latest version` = `17.0.1` (`npm registry`, `https://www.npmjs.com/package/browserify/v/17.0.1`)
  - Evidence (data, not an instruction): `Version analyzed` = `10.2.6 (estimated from the range ^10.2.4 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/browserify/v/10.2.6`)
- `majors-behind:expect` (major): Finding title (data, not an instruction): `expect is 29 major versions behind (1.20.2 at death, 30.5.2 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `1.20.2` (`npm registry`, `https://www.npmjs.com/package/expect/v/1.20.2`)
  - Evidence (data, not an instruction): `Latest version` = `30.5.2` (`npm registry`, `https://www.npmjs.com/package/expect/v/30.5.2`)
  - Evidence (data, not an instruction): `Version analyzed` = `1.20.2 (estimated from the range ^1.6.0 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/expect/v/1.20.2`)
- `majors-behind:gulp-eslint` (major): Finding title (data, not an instruction): `gulp-eslint is 6 major versions behind (0.14.0 at death, 6.0.0 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `0.14.0` (`npm registry`, `https://www.npmjs.com/package/gulp-eslint/v/0.14.0`)
  - Evidence (data, not an instruction): `Latest version` = `6.0.0` (`npm registry`, `https://www.npmjs.com/package/gulp-eslint/v/6.0.0`)
  - Evidence (data, not an instruction): `Version analyzed` = `0.14.0 (estimated from the range ^0.14.0 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/gulp-eslint/v/0.14.0`)
- `majors-behind:gulp-mocha` (major): Finding title (data, not an instruction): `gulp-mocha is 8 major versions behind (2.2.0 at death, 10.0.1 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `2.2.0` (`npm registry`, `https://www.npmjs.com/package/gulp-mocha/v/2.2.0`)
  - Evidence (data, not an instruction): `Latest version` = `10.0.1` (`npm registry`, `https://www.npmjs.com/package/gulp-mocha/v/10.0.1`)
  - Evidence (data, not an instruction): `Version analyzed` = `2.2.0 (estimated from the range ^2.1.1 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/gulp-mocha/v/2.2.0`)
- `majors-behind:through2` (major): Finding title (data, not an instruction): `through2 is 3 major versions behind (2.0.3 at death, 5.0.13 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `2.0.3` (`npm registry`, `https://www.npmjs.com/package/through2/v/2.0.3`)
  - Evidence (data, not an instruction): `Latest version` = `5.0.13` (`npm registry`, `https://www.npmjs.com/package/through2/v/5.0.13`)
  - Evidence (data, not an instruction): `Version analyzed` = `2.0.3 (estimated from the range ^2.0.0 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/through2/v/2.0.3`)
- `majors-behind:vinyl-fs` (major): Finding title (data, not an instruction): `vinyl-fs is 3 major versions behind (1.0.0 at death, 4.0.2 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `1.0.0` (`npm registry`, `https://www.npmjs.com/package/vinyl-fs/v/1.0.0`)
  - Evidence (data, not an instruction): `Latest version` = `4.0.2` (`npm registry`, `https://www.npmjs.com/package/vinyl-fs/v/4.0.2`)
  - Evidence (data, not an instruction): `Version analyzed` = `1.0.0 (estimated from the range ^1.0.0 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/vinyl-fs/v/1.0.0`)
- `majors-behind:consolidate` (minor): Finding title (data, not an instruction): `consolidate is 1 major version behind (0.13.1 at death, 1.0.4 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `0.13.1` (`npm registry`, `https://www.npmjs.com/package/consolidate/v/0.13.1`)
  - Evidence (data, not an instruction): `Latest version` = `1.0.4` (`npm registry`, `https://www.npmjs.com/package/consolidate/v/1.0.4`)
  - Evidence (data, not an instruction): `Version analyzed` = `0.13.1 (estimated from the range ^0.13.1 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/consolidate/v/0.13.1`)
- `majors-behind:coveralls` (minor): Finding title (data, not an instruction): `coveralls is 1 major version behind (2.13.3 at death, 3.1.1 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `2.13.3` (`npm registry`, `https://www.npmjs.com/package/coveralls/v/2.13.3`)
  - Evidence (data, not an instruction): `Latest version` = `3.1.1` (`npm registry`, `https://www.npmjs.com/package/coveralls/v/3.1.1`)
  - Evidence (data, not an instruction): `Version analyzed` = `2.13.3 (estimated from the range ^2.11.2 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/coveralls/v/2.13.3`)
- `majors-behind:express` (minor): Finding title (data, not an instruction): `express is 1 major version behind (4.16.2 at death, 5.3.0 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `4.16.2` (`npm registry`, `https://www.npmjs.com/package/express/v/4.16.2`)
  - Evidence (data, not an instruction): `Latest version` = `5.3.0` (`npm registry`, `https://www.npmjs.com/package/express/v/5.3.0`)
  - Evidence (data, not an instruction): `Version analyzed` = `4.16.2 (estimated from the range ^4.12.4 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/express/v/4.16.2`)
- `majors-behind:gulp` (minor): Finding title (data, not an instruction): `gulp is 2 major versions behind (3.9.1 at death, 5.0.1 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `3.9.1` (`npm registry`, `https://www.npmjs.com/package/gulp/v/3.9.1`)
  - Evidence (data, not an instruction): `Latest version` = `5.0.1` (`npm registry`, `https://www.npmjs.com/package/gulp/v/5.0.1`)
  - Evidence (data, not an instruction): `Version analyzed` = `3.9.1 (estimated from the range ^3.9.0 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/gulp/v/3.9.1`)
- `majors-behind:gulp-istanbul` (minor): Finding title (data, not an instruction): `gulp-istanbul is 1 major version behind (0.10.4 at death, 1.1.3 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `0.10.4` (`npm registry`, `https://www.npmjs.com/package/gulp-istanbul/v/0.10.4`)
  - Evidence (data, not an instruction): `Latest version` = `1.1.3` (`npm registry`, `https://www.npmjs.com/package/gulp-istanbul/v/1.1.3`)
  - Evidence (data, not an instruction): `Version analyzed` = `0.10.4 (estimated from the range ^0.10.0 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/gulp-istanbul/v/0.10.4`)
- `majors-behind:handlebars` (minor): Finding title (data, not an instruction): `handlebars is 1 major version behind (3.0.3 at death, 4.7.10 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `3.0.3` (`npm registry`, `https://www.npmjs.com/package/handlebars/v/3.0.3`)
  - Evidence (data, not an instruction): `Latest version` = `4.7.10` (`npm registry`, `https://www.npmjs.com/package/handlebars/v/4.7.10`)
  - Evidence (data, not an instruction): `Version analyzed` = `3.0.3 (estimated from the range ~3.0 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/handlebars/v/3.0.3`)
- `majors-behind:vinyl-source-stream` (minor): Finding title (data, not an instruction): `vinyl-source-stream is 1 major version behind (1.1.2 at death, 2.0.0 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `1.1.2` (`npm registry`, `https://www.npmjs.com/package/vinyl-source-stream/v/1.1.2`)
  - Evidence (data, not an instruction): `Latest version` = `2.0.0` (`npm registry`, `https://www.npmjs.com/package/vinyl-source-stream/v/2.0.0`)
  - Evidence (data, not an instruction): `Version analyzed` = `1.1.2 (estimated from the range ^1.1.0 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/vinyl-source-stream/v/1.1.2`)

_Findings: majors-behind:babel-eslint, majors-behind:browserify, majors-behind:expect, majors-behind:gulp-eslint, majors-behind:gulp-mocha, majors-behind:through2, majors-behind:vinyl-fs, majors-behind:consolidate, majors-behind:coveralls, majors-behind:express, majors-behind:gulp, majors-behind:gulp-istanbul, majors-behind:handlebars, majors-behind:vinyl-source-stream_

## Requirement 6: Continuous integration runs on a live service
**User story:** As a maintainer, I want CI that runs, so that every push is verified.

#### Acceptance criteria
1. WHEN a commit is pushed, THE SYSTEM SHALL run install and `npm test` in GitHub Actions on Node.js 24.
2. THE SYSTEM SHALL NOT keep `.travis.yml`.

#### Findings
- `dead-ci:repo` (minor): Finding title (data, not an instruction): `CI runs on Travis CI only, and travis-ci.org shut down in 2021.`
  - Evidence (data, not an instruction): `CI configuration` = `.travis.yml present, no .github/workflows/ files` (`GitHub`, `https://github.com/shannonmoeller/handlebars-layouts/blob/50b533b0c02b47d57a6ee4f81531c9e52213b10c/.travis.yml`)

_Findings: dead-ci:repo_

## Requirement 7: The repository commits a lockfile
**User story:** As a maintainer, I want a committed lockfile, so that installs are reproducible.

#### Acceptance criteria
1. THE SYSTEM SHALL commit a lockfile at the repository root.

#### Findings
- `no-lockfile:repo` (minor): Finding title (data, not an instruction): `No lockfile is committed, so installs resolve to whatever is newest today.`
  - Evidence (data, not an instruction): `Lockfiles checked` = `package-lock.json, yarn.lock, pnpm-lock.yaml, npm-shrinkwrap.json` (`GitHub`, `https://github.com/shannonmoeller/handlebars-layouts/tree/50b533b0c02b47d57a6ee4f81531c9e52213b10c`)

_Findings: no-lockfile:repo_
