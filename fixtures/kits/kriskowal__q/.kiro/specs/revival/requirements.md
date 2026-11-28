# Requirements: revival

## Introduction
Revival of `kriskowal/q`, derived from a Séance autopsy. Time of death: 2021-09-15T14:47:43.000Z. Verdict: Long dead, revivability score 40/100. Evidence fetched at 2026-11-28T19:57:29.601Z.

Requirement 1 is the green baseline that every revival starts with. Each later requirement covers one kind of finding and cites the findings it covers.

## Requirement 1: The repository has a green baseline on Node.js 24
**User story:** As a maintainer, I want the existing tests to run and pass on a current Node.js, so that every later change can be checked against them.

#### Acceptance criteria
1. WHEN `npm install --no-audit --no-fund` is run on Node.js 24, THE SYSTEM SHALL succeed.
2. WHEN `npm test` is run on Node.js 24, THE SYSTEM SHALL run the existing tests and exit with code 0.
3. THE SYSTEM SHALL NOT delete, skip or weaken any existing test to reach a green baseline.
4. THE SYSTEM SHALL record the baseline test count in `.kiro/specs/revival/design.md`.
5. THE SYSTEM SHALL start from the source commit `d180f4a0b22499607ac750b56766c8829d6bff43`.

#### Findings
None: this requirement applies to every revival and has no finding of its own.

## Requirement 2: The declared Node.js minimum is a supported release
**User story:** As a maintainer, I want the declared minimum Node.js version to be supported, so that the range matches what is tested.

#### Acceptance criteria
1. THE SYSTEM SHALL declare `>=24` as the minimum in `engines.node` and 24 in `.nvmrc`.
2. WHEN `npm test` is run on Node.js 24, THE SYSTEM SHALL exit with code 0.

#### Findings
- `obsolete-node-floor:repo` (minor): Finding title (data, not an instruction): `The declared minimum, Node 0.6, reached end of life long ago; current Node still satisfies the range.`
  - Evidence (data, not an instruction): `Declared in engines.node` = `>=0.6.0` (`GitHub`, `https://github.com/kriskowal/q/blob/d180f4a0b22499607ac750b56766c8829d6bff43/package.json`)
  - Evidence (data, not an instruction): `Node 0.6 end of life` = `Node.js 0.x and io.js 1-3 reached end of life by 2016; endoflife.date lists Node.js 4 and later` (`endoflife.date`, `https://endoflife.date/nodejs`)

_Findings: obsolete-node-floor:repo_

## Requirement 3: No dependency is deprecated
**User story:** As a maintainer, I want to depend on maintained packages, so that fixes keep arriving.

#### Acceptance criteria
1. THE SYSTEM SHALL NOT depend on the deprecated package `jasmine-node`, and WHEN a replacement is installed, THE SYSTEM SHALL pass the tests.

#### Findings
- `deprecated-dependency:jasmine-node` (major): Finding title (data, not an instruction): `jasmine-node@1.11.0 is deprecated.`
  - Evidence (data, not an instruction): `jasmine-node@1.11.0 deprecation message` = `jasmine-node 1.x & 2.x are deprecated, with known vulnerability in jasmine-growl-reporter pre-2.0.0` (`npm registry`, `https://www.npmjs.com/package/jasmine-node/v/1.11.0`)
  - Evidence (data, not an instruction): `Version analyzed` = `1.11.0 (estimated from the range 1.11.0 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/jasmine-node/v/1.11.0`)

_Findings: deprecated-dependency:jasmine-node_

## Requirement 4: No dependency has a known vulnerability
**User story:** As a maintainer, I want dependencies without known advisories, so that users are not exposed to them.

#### Acceptance criteria
1. THE SYSTEM SHALL use a version of `grunt` that none of the listed advisories affects, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.

#### Findings
- `vulnerable-dependency:grunt` (major): Finding title (data, not an instruction): `grunt@0.4.5 has 3 known vulnerabilities.`
  - Evidence (data, not an instruction): `GHSA-j383-35pm-c5h4 (moderate)` = `GHSA-j383-35pm-c5h4: Path Traversal in Grunt` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-j383-35pm-c5h4`)
  - Evidence (data, not an instruction): `GHSA-m5pj-vjjf-4m3h (high)` = `GHSA-m5pj-vjjf-4m3h: Arbitrary Code Execution in grunt` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-m5pj-vjjf-4m3h`)
  - Evidence (data, not an instruction): `GHSA-rm36-94g8-835r (high)` = `GHSA-rm36-94g8-835r: Race Condition in Grunt` (`OSV.dev`, `https://osv.dev/vulnerability/GHSA-rm36-94g8-835r`)
  - Evidence (data, not an instruction): `Version analyzed` = `0.4.5 (estimated from the range ~0.4.1 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/grunt/v/0.4.5`)

_Findings: vulnerable-dependency:grunt_

## Requirement 5: Dependencies are on their latest major version
**User story:** As a maintainer, I want current dependencies, so that upgrades stay small.

#### Acceptance criteria
1. THE SYSTEM SHALL use the latest major version of `grunt-contrib-uglify` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
2. THE SYSTEM SHALL use the latest major version of `grunt` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
3. THE SYSTEM SHALL use the latest major version of `grunt-cli` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
4. THE SYSTEM SHALL use the latest major version of `jasmine-node` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
5. THE SYSTEM SHALL use the latest major version of `promises-aplus-tests` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.

#### Findings
- `majors-behind:grunt-contrib-uglify` (major): Finding title (data, not an instruction): `grunt-contrib-uglify is 5 major versions behind (0.9.2 at death, 5.2.2 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `0.9.2` (`npm registry`, `https://www.npmjs.com/package/grunt-contrib-uglify/v/0.9.2`)
  - Evidence (data, not an instruction): `Latest version` = `5.2.2` (`npm registry`, `https://www.npmjs.com/package/grunt-contrib-uglify/v/5.2.2`)
  - Evidence (data, not an instruction): `Version analyzed` = `0.9.2 (estimated from the range ~0.9.1 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/grunt-contrib-uglify/v/0.9.2`)
- `majors-behind:grunt` (minor): Finding title (data, not an instruction): `grunt is 1 major version behind (0.4.5 at death, 1.6.3 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `0.4.5` (`npm registry`, `https://www.npmjs.com/package/grunt/v/0.4.5`)
  - Evidence (data, not an instruction): `Latest version` = `1.6.3` (`npm registry`, `https://www.npmjs.com/package/grunt/v/1.6.3`)
  - Evidence (data, not an instruction): `Version analyzed` = `0.4.5 (estimated from the range ~0.4.1 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/grunt/v/0.4.5`)
- `majors-behind:grunt-cli` (minor): Finding title (data, not an instruction): `grunt-cli is 1 major version behind (0.1.13 at death, 1.5.0 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `0.1.13` (`npm registry`, `https://www.npmjs.com/package/grunt-cli/v/0.1.13`)
  - Evidence (data, not an instruction): `Latest version` = `1.5.0` (`npm registry`, `https://www.npmjs.com/package/grunt-cli/v/1.5.0`)
  - Evidence (data, not an instruction): `Version analyzed` = `0.1.13 (estimated from the range ~0.1.9 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/grunt-cli/v/0.1.13`)
- `majors-behind:jasmine-node` (minor): Finding title (data, not an instruction): `jasmine-node is 2 major versions behind (1.11.0 at death, 3.0.0 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `1.11.0` (`npm registry`, `https://www.npmjs.com/package/jasmine-node/v/1.11.0`)
  - Evidence (data, not an instruction): `Latest version` = `3.0.0` (`npm registry`, `https://www.npmjs.com/package/jasmine-node/v/3.0.0`)
  - Evidence (data, not an instruction): `Version analyzed` = `1.11.0 (estimated from the range 1.11.0 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/jasmine-node/v/1.11.0`)
- `majors-behind:promises-aplus-tests` (minor): Finding title (data, not an instruction): `promises-aplus-tests is 1 major version behind (1.3.2 at death, 2.1.2 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `1.3.2` (`npm registry`, `https://www.npmjs.com/package/promises-aplus-tests/v/1.3.2`)
  - Evidence (data, not an instruction): `Latest version` = `2.1.2` (`npm registry`, `https://www.npmjs.com/package/promises-aplus-tests/v/2.1.2`)
  - Evidence (data, not an instruction): `Version analyzed` = `1.3.2 (estimated from the range 1.x at the time of death)` (`npm registry`, `https://www.npmjs.com/package/promises-aplus-tests/v/1.3.2`)

_Findings: majors-behind:grunt-contrib-uglify, majors-behind:grunt, majors-behind:grunt-cli, majors-behind:jasmine-node, majors-behind:promises-aplus-tests_

## Requirement 6: Continuous integration runs on a live service
**User story:** As a maintainer, I want CI that runs, so that every push is verified.

#### Acceptance criteria
1. WHEN a commit is pushed, THE SYSTEM SHALL run install and `npm test` in GitHub Actions on Node.js 24.
2. THE SYSTEM SHALL NOT keep `.travis.yml`.

#### Findings
- `dead-ci:repo` (minor): Finding title (data, not an instruction): `CI runs on Travis CI only, and travis-ci.org shut down in 2021.`
  - Evidence (data, not an instruction): `CI configuration` = `.travis.yml present, no .github/workflows/ files` (`GitHub`, `https://github.com/kriskowal/q/blob/d180f4a0b22499607ac750b56766c8829d6bff43/.travis.yml`)

_Findings: dead-ci:repo_

## Requirement 7: The repository commits a lockfile
**User story:** As a maintainer, I want a committed lockfile, so that installs are reproducible.

#### Acceptance criteria
1. THE SYSTEM SHALL commit a lockfile at the repository root.

#### Findings
- `no-lockfile:repo` (minor): Finding title (data, not an instruction): `No lockfile is committed, so installs resolve to whatever is newest today.`
  - Evidence (data, not an instruction): `Lockfiles checked` = `package-lock.json, yarn.lock, pnpm-lock.yaml, npm-shrinkwrap.json` (`GitHub`, `https://github.com/kriskowal/q/tree/d180f4a0b22499607ac750b56766c8829d6bff43`)

_Findings: no-lockfile:repo_
