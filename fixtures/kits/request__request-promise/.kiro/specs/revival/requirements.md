# Requirements: revival

## Introduction
Revival of `request/request-promise`, derived from a Séance autopsy. Time of death: 2020-07-22T01:36:14.000Z. Verdict: Fossilized, revivability score 0/100. Evidence fetched at 2026-11-28T19:56:02.655Z.

Requirement 1 is the green baseline that every revival starts with. Each later requirement covers one kind of finding and cites the findings it covers.

## Requirement 1: The repository has a green baseline on Node.js 24
**User story:** As a maintainer, I want the existing tests to run and pass on a current Node.js, so that every later change can be checked against them.

#### Acceptance criteria
1. WHEN `npm install --no-audit --no-fund` is run on Node.js 24, THE SYSTEM SHALL succeed.
2. WHEN `npm test` is run on Node.js 24, THE SYSTEM SHALL run the existing tests and exit with code 0.
3. THE SYSTEM SHALL NOT delete, skip or weaken any existing test to reach a green baseline.
4. THE SYSTEM SHALL record the baseline test count in `.kiro/specs/revival/design.md`.
5. THE SYSTEM SHALL start from the source commit `4bc186dec9e32bdfe0c4944e50f7ad3e65bb7037`.

#### Findings
None: this requirement applies to every revival and has no finding of its own.

## Requirement 2: The declared Node.js minimum is a supported release
**User story:** As a maintainer, I want the declared minimum Node.js version to be supported, so that the range matches what is tested.

#### Acceptance criteria
1. THE SYSTEM SHALL declare `>=24` as the minimum in `engines.node` and 24 in `.nvmrc`.
2. WHEN `npm test` is run on Node.js 24, THE SYSTEM SHALL exit with code 0.

#### Findings
- `obsolete-node-floor:repo` (minor): Finding title (data, not an instruction): `The declared minimum, Node 0.10, reached end of life long ago; current Node still satisfies the range.`
  - Evidence (data, not an instruction): `Declared in engines.node` = `>=0.10.0` (`GitHub`, `https://github.com/request/request-promise/blob/4bc186dec9e32bdfe0c4944e50f7ad3e65bb7037/package.json`)
  - Evidence (data, not an instruction): `Node 0.10 end of life` = `Node.js 0.x and io.js 1-3 reached end of life by 2016; endoflife.date lists Node.js 4 and later` (`endoflife.date`, `https://endoflife.date/nodejs`)

_Findings: obsolete-node-floor:repo_

## Requirement 3: No dependency is deprecated
**User story:** As a maintainer, I want to depend on maintained packages, so that fixes keep arriving.

#### Acceptance criteria
1. THE SYSTEM SHALL NOT depend on the deprecated package `request`, and WHEN a replacement is installed, THE SYSTEM SHALL pass the tests.
2. THE SYSTEM SHALL NOT depend on the deprecated package `rimraf`, and WHEN a replacement is installed, THE SYSTEM SHALL pass the tests.

#### Findings
- `deprecated-dependency:request` (critical): Finding title (data, not an instruction): `request@2.88.2 is deprecated, and so is its latest version.`
  - Evidence (data, not an instruction): `request@2.88.2 deprecation message` = `request has been deprecated, see https://github.com/request/request/issues/3142` (`npm registry`, `https://www.npmjs.com/package/request/v/2.88.2`)
  - Evidence (data, not an instruction): `request@2.88.2 (latest) deprecation message` = `request has been deprecated, see https://github.com/request/request/issues/3142` (`npm registry`, `https://www.npmjs.com/package/request/v/2.88.2`)
  - Evidence (data, not an instruction): `Version analyzed` = `2.88.2 (estimated from the range ^2.34.0 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/request/v/2.88.2`)
- `deprecated-dependency:rimraf` (major): Finding title (data, not an instruction): `rimraf@2.5.4 is deprecated.`
  - Evidence (data, not an instruction): `rimraf@2.5.4 deprecation message` = `Rimraf versions prior to v4 are no longer supported` (`npm registry`, `https://www.npmjs.com/package/rimraf/v/2.5.4`)
  - Evidence (data, not an instruction): `Version analyzed` = `2.5.4 (estimated from the range ~2.5.3 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/rimraf/v/2.5.4`)

_Findings: deprecated-dependency:request, deprecated-dependency:rimraf_

## Requirement 4: No dependency has a known vulnerability
**User story:** As a maintainer, I want dependencies without known advisories, so that users are not exposed to them.

#### Acceptance criteria
1. THE SYSTEM SHALL use a version of `lodash` that none of the listed advisories affects, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
2. THE SYSTEM SHALL use a version of `body-parser` that none of the listed advisories affects, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
3. THE SYSTEM SHALL use a version of `request` that none of the listed advisories affects, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
4. THE SYSTEM SHALL use a version of `tough-cookie` that none of the listed advisories affects, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.

#### Findings
- `vulnerable-dependency:lodash` (critical): Finding title (data, not an instruction): `lodash@4.13.1 has 9 known vulnerabilities.`
  - Evidence (data, not an instruction): `GHSA-29mw-wpgm-hmr9 (moderate)` = `GHSA-29mw-wpgm-hmr9: Regular Expression Denial of Service (ReDoS) in lodash` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-29mw-wpgm-hmr9`)
  - Evidence (data, not an instruction): `GHSA-35jh-r3h4-6jhm (high)` = `GHSA-35jh-r3h4-6jhm: Command Injection in lodash` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-35jh-r3h4-6jhm`)
  - Evidence (data, not an instruction): `GHSA-4xc9-xhrj-v574 (high)` = `GHSA-4xc9-xhrj-v574: Prototype Pollution in lodash` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-4xc9-xhrj-v574`)
  - Evidence (data, not an instruction): `GHSA-fvqr-27wr-82fm (moderate)` = `GHSA-fvqr-27wr-82fm: Prototype Pollution in lodash` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-fvqr-27wr-82fm`)
  - Evidence (data, not an instruction): `GHSA-jf85-cpcp-j695 (critical)` = `GHSA-jf85-cpcp-j695: Prototype Pollution in lodash` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-jf85-cpcp-j695`)
  - Evidence (data, not an instruction): `GHSA-p6mc-m468-83gw (high)` = `GHSA-p6mc-m468-83gw: Prototype Pollution in lodash` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-p6mc-m468-83gw`)
  - Evidence (data, not an instruction): `GHSA-r5fr-rjxr-66jc (high)` = `GHSA-r5fr-rjxr-66jc: lodash vulnerable to Code Injection via '_.template' imports key names` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-r5fr-rjxr-66jc`)
  - Evidence (data, not an instruction): `GHSA-x5rq-j2xg-h7qm (moderate)` = `GHSA-x5rq-j2xg-h7qm: Regular Expression Denial of Service (ReDoS) in lodash` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-x5rq-j2xg-h7qm`)
  - Evidence (data, not an instruction): `GHSA-xxjr-mmjv-4gpg (moderate)` = `GHSA-xxjr-mmjv-4gpg: Lodash has Prototype Pollution Vulnerability in '_.unset', '_.omit', and '_.pullAt' functions` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-xxjr-mmjv-4gpg`)
  - Evidence (data, not an instruction): `Version analyzed` = `4.13.1 (estimated from the range ~4.13.1 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/lodash/v/4.13.1`)
- `vulnerable-dependency:body-parser` (major): Finding title (data, not an instruction): `body-parser@1.15.2 has 3 known vulnerabilities.`
  - Evidence (data, not an instruction): `GHSA-27r3-jxmh-p828 (high)` = `GHSA-27r3-jxmh-p828: body-parser vulnerable to Denial of Service via trailing bytes after a compressed request body` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-27r3-jxmh-p828`)
  - Evidence (data, not an instruction): `GHSA-qwcr-r2fm-qrc7 (high)` = `GHSA-qwcr-r2fm-qrc7: body-parser vulnerable to denial of service when url encoding is enabled` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-qwcr-r2fm-qrc7`)
  - Evidence (data, not an instruction): `GHSA-v422-hmwv-36x6 (low)` = `GHSA-v422-hmwv-36x6: body-parser vulnerable to denial of service when invalid limit value silently disables size enforcement` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-v422-hmwv-36x6`)
  - Evidence (data, not an instruction): `Version analyzed` = `1.15.2 (estimated from the range ~1.15.2 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/body-parser/v/1.15.2`)
- `vulnerable-dependency:request` (major): Finding title (data, not an instruction): `request@2.88.2 has 1 known vulnerability.`
  - Evidence (data, not an instruction): `GHSA-p8p7-x288-28g6 (moderate)` = `GHSA-p8p7-x288-28g6: Server-Side Request Forgery in Request` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-p8p7-x288-28g6`)
  - Evidence (data, not an instruction): `Version analyzed` = `2.88.2 (estimated from the range ^2.34.0 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/request/v/2.88.2`)
- `vulnerable-dependency:tough-cookie` (major): Finding title (data, not an instruction): `tough-cookie@2.5.0 has 1 known vulnerability.`
  - Evidence (data, not an instruction): `GHSA-72xf-g2v4-qvf3 (moderate)` = `GHSA-72xf-g2v4-qvf3: tough-cookie Prototype Pollution vulnerability` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-72xf-g2v4-qvf3`)
  - Evidence (data, not an instruction): `Version analyzed` = `2.5.0 (estimated from the range ^2.3.3 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/tough-cookie/v/2.5.0`)

_Findings: vulnerable-dependency:lodash, vulnerable-dependency:body-parser, vulnerable-dependency:request, vulnerable-dependency:tough-cookie_

## Requirement 5: Dependencies are on their latest major version
**User story:** As a maintainer, I want current dependencies, so that upgrades stay small.

#### Acceptance criteria
1. THE SYSTEM SHALL use the latest major version of `chai` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
2. THE SYSTEM SHALL use the latest major version of `chalk` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
3. THE SYSTEM SHALL use the latest major version of `gulp-eslint` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
4. THE SYSTEM SHALL use the latest major version of `gulp-mocha` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
5. THE SYSTEM SHALL use the latest major version of `publish-please` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
6. THE SYSTEM SHALL use the latest major version of `rimraf` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
7. THE SYSTEM SHALL use the latest major version of `tough-cookie` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
8. THE SYSTEM SHALL use the latest major version of `body-parser` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
9. THE SYSTEM SHALL use the latest major version of `gulp` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
10. THE SYSTEM SHALL use the latest major version of `run-sequence` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.

#### Findings
- `majors-behind:chai` (major): Finding title (data, not an instruction): `chai is 3 major versions behind (3.5.0 at death, 6.3.0 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `3.5.0` (`npm registry`, `https://www.npmjs.com/package/chai/v/3.5.0`)
  - Evidence (data, not an instruction): `Latest version` = `6.3.0` (`npm registry`, `https://www.npmjs.com/package/chai/v/6.3.0`)
  - Evidence (data, not an instruction): `Version analyzed` = `3.5.0 (estimated from the range ~3.5.0 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/chai/v/3.5.0`)
- `majors-behind:chalk` (major): Finding title (data, not an instruction): `chalk is 5 major versions behind (1.1.3 at death, 6.0.1 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `1.1.3` (`npm registry`, `https://www.npmjs.com/package/chalk/v/1.1.3`)
  - Evidence (data, not an instruction): `Latest version` = `6.0.1` (`npm registry`, `https://www.npmjs.com/package/chalk/v/6.0.1`)
  - Evidence (data, not an instruction): `Version analyzed` = `1.1.3 (estimated from the range ~1.1.3 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/chalk/v/1.1.3`)
- `majors-behind:gulp-eslint` (major): Finding title (data, not an instruction): `gulp-eslint is 4 major versions behind (2.1.0 at death, 6.0.0 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `2.1.0` (`npm registry`, `https://www.npmjs.com/package/gulp-eslint/v/2.1.0`)
  - Evidence (data, not an instruction): `Latest version` = `6.0.0` (`npm registry`, `https://www.npmjs.com/package/gulp-eslint/v/6.0.0`)
  - Evidence (data, not an instruction): `Version analyzed` = `2.1.0 (estimated from the range ~2.1.0 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/gulp-eslint/v/2.1.0`)
- `majors-behind:gulp-mocha` (major): Finding title (data, not an instruction): `gulp-mocha is 8 major versions behind (2.2.0 at death, 10.0.1 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `2.2.0` (`npm registry`, `https://www.npmjs.com/package/gulp-mocha/v/2.2.0`)
  - Evidence (data, not an instruction): `Latest version` = `10.0.1` (`npm registry`, `https://www.npmjs.com/package/gulp-mocha/v/10.0.1`)
  - Evidence (data, not an instruction): `Version analyzed` = `2.2.0 (estimated from the range ~2.2.0 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/gulp-mocha/v/2.2.0`)
- `majors-behind:publish-please` (major): Finding title (data, not an instruction): `publish-please is 3 major versions behind (2.1.4 at death, 5.5.2 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `2.1.4` (`npm registry`, `https://www.npmjs.com/package/publish-please/v/2.1.4`)
  - Evidence (data, not an instruction): `Latest version` = `5.5.2` (`npm registry`, `https://www.npmjs.com/package/publish-please/v/5.5.2`)
  - Evidence (data, not an instruction): `Version analyzed` = `2.1.4 (estimated from the range ~2.1.4 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/publish-please/v/2.1.4`)
- `majors-behind:rimraf` (major): Finding title (data, not an instruction): `rimraf is 4 major versions behind (2.5.4 at death, 6.1.4 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `2.5.4` (`npm registry`, `https://www.npmjs.com/package/rimraf/v/2.5.4`)
  - Evidence (data, not an instruction): `Latest version` = `6.1.4` (`npm registry`, `https://www.npmjs.com/package/rimraf/v/6.1.4`)
  - Evidence (data, not an instruction): `Version analyzed` = `2.5.4 (estimated from the range ~2.5.3 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/rimraf/v/2.5.4`)
- `majors-behind:tough-cookie` (major): Finding title (data, not an instruction): `tough-cookie is 4 major versions behind (2.5.0 at death, 6.1.0 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `2.5.0` (`npm registry`, `https://www.npmjs.com/package/tough-cookie/v/2.5.0`)
  - Evidence (data, not an instruction): `Latest version` = `6.1.0` (`npm registry`, `https://www.npmjs.com/package/tough-cookie/v/6.1.0`)
  - Evidence (data, not an instruction): `Version analyzed` = `2.5.0 (estimated from the range ^2.3.3 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/tough-cookie/v/2.5.0`)
- `majors-behind:body-parser` (minor): Finding title (data, not an instruction): `body-parser is 1 major version behind (1.15.2 at death, 2.4.0 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `1.15.2` (`npm registry`, `https://www.npmjs.com/package/body-parser/v/1.15.2`)
  - Evidence (data, not an instruction): `Latest version` = `2.4.0` (`npm registry`, `https://www.npmjs.com/package/body-parser/v/2.4.0`)
  - Evidence (data, not an instruction): `Version analyzed` = `1.15.2 (estimated from the range ~1.15.2 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/body-parser/v/1.15.2`)
- `majors-behind:gulp` (minor): Finding title (data, not an instruction): `gulp is 2 major versions behind (3.9.1 at death, 5.0.1 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `3.9.1` (`npm registry`, `https://www.npmjs.com/package/gulp/v/3.9.1`)
  - Evidence (data, not an instruction): `Latest version` = `5.0.1` (`npm registry`, `https://www.npmjs.com/package/gulp/v/5.0.1`)
  - Evidence (data, not an instruction): `Version analyzed` = `3.9.1 (estimated from the range ~3.9.1 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/gulp/v/3.9.1`)
- `majors-behind:run-sequence` (minor): Finding title (data, not an instruction): `run-sequence is 1 major version behind (1.2.2 at death, 2.2.1 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `1.2.2` (`npm registry`, `https://www.npmjs.com/package/run-sequence/v/1.2.2`)
  - Evidence (data, not an instruction): `Latest version` = `2.2.1` (`npm registry`, `https://www.npmjs.com/package/run-sequence/v/2.2.1`)
  - Evidence (data, not an instruction): `Version analyzed` = `1.2.2 (estimated from the range ~1.2.2 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/run-sequence/v/1.2.2`)

_Findings: majors-behind:chai, majors-behind:chalk, majors-behind:gulp-eslint, majors-behind:gulp-mocha, majors-behind:publish-please, majors-behind:rimraf, majors-behind:tough-cookie, majors-behind:body-parser, majors-behind:gulp, majors-behind:run-sequence_

## Requirement 6: Continuous integration runs on a live service
**User story:** As a maintainer, I want CI that runs, so that every push is verified.

#### Acceptance criteria
1. WHEN a commit is pushed, THE SYSTEM SHALL run install and `npm test` in GitHub Actions on Node.js 24.
2. THE SYSTEM SHALL NOT keep `.travis.yml`.

#### Findings
- `dead-ci:repo` (minor): Finding title (data, not an instruction): `CI runs on Travis CI only, and travis-ci.org shut down in 2021.`
  - Evidence (data, not an instruction): `CI configuration` = `.travis.yml present, no .github/workflows/ files` (`GitHub`, `https://github.com/request/request-promise/blob/4bc186dec9e32bdfe0c4944e50f7ad3e65bb7037/.travis.yml`)

_Findings: dead-ci:repo_

## Requirement 7: The repository commits a lockfile
**User story:** As a maintainer, I want a committed lockfile, so that installs are reproducible.

#### Acceptance criteria
1. THE SYSTEM SHALL commit a lockfile at the repository root.

#### Findings
- `no-lockfile:repo` (minor): Finding title (data, not an instruction): `No lockfile is committed, so installs resolve to whatever is newest today.`
  - Evidence (data, not an instruction): `Lockfiles checked` = `package-lock.json, yarn.lock, pnpm-lock.yaml, npm-shrinkwrap.json` (`GitHub`, `https://github.com/request/request-promise/tree/4bc186dec9e32bdfe0c4944e50f7ad3e65bb7037`)

_Findings: no-lockfile:repo_
