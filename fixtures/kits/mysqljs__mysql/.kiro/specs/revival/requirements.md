# Requirements: revival

## Introduction
Revival of `mysqljs/mysql`, derived from a Séance autopsy. Time of death: 2022-03-13T21:21:01.000Z. Verdict: Dead, revivability score 60/100. Evidence fetched at 2026-11-28T19:57:15.228Z.

Requirement 1 is the green baseline that every revival starts with. Each later requirement covers one kind of finding and cites the findings it covers.

## Requirement 1: The repository has a green baseline on Node.js 24
**User story:** As a maintainer, I want the existing tests to run and pass on a current Node.js, so that every later change can be checked against them.

#### Acceptance criteria
1. WHEN `npm install --no-audit --no-fund` is run on Node.js 24, THE SYSTEM SHALL succeed.
2. WHEN `npm test` is run on Node.js 24, THE SYSTEM SHALL run the existing tests and exit with code 0.
3. THE SYSTEM SHALL NOT delete, skip or weaken any existing test to reach a green baseline.
4. THE SYSTEM SHALL record the baseline test count in `.kiro/specs/revival/design.md`.
5. THE SYSTEM SHALL start from the source commit `dc9c152a87ec51a1f647447268917243d2eab1fd`.

#### Findings
None: this requirement applies to every revival and has no finding of its own.

## Requirement 2: The declared Node.js minimum is a supported release
**User story:** As a maintainer, I want the declared minimum Node.js version to be supported, so that the range matches what is tested.

#### Acceptance criteria
1. THE SYSTEM SHALL declare `>=24` as the minimum in `engines.node` and 24 in `.nvmrc`.
2. WHEN `npm test` is run on Node.js 24, THE SYSTEM SHALL exit with code 0.

#### Findings
- `obsolete-node-floor:repo` (minor): Finding title (data, not an instruction): `The declared minimum, Node 0.6, reached end of life long ago; current Node still satisfies the range.`
  - Evidence (data, not an instruction): `Declared in engines.node` = `>= 0.6` (`GitHub`, `https://github.com/mysqljs/mysql/blob/dc9c152a87ec51a1f647447268917243d2eab1fd/package.json`)
  - Evidence (data, not an instruction): `Node 0.6 end of life` = `Node.js 0.x and io.js 1-3 reached end of life by 2016; endoflife.date lists Node.js 4 and later` (`endoflife.date`, `https://endoflife.date/nodejs`)

_Findings: obsolete-node-floor:repo_

## Requirement 3: No dependency is deprecated
**User story:** As a maintainer, I want to depend on maintained packages, so that fixes keep arriving.

#### Acceptance criteria
1. THE SYSTEM SHALL NOT depend on the deprecated package `eslint`, and WHEN a replacement is installed, THE SYSTEM SHALL pass the tests.

#### Findings
- `deprecated-dependency:eslint` (major): Finding title (data, not an instruction): `eslint@7.32.0 is deprecated.`
  - Evidence (data, not an instruction): `eslint@7.32.0 deprecation message` = `This version is no longer supported. Please see https://eslint.org/version-support for other options.` (`npm registry`, `https://www.npmjs.com/package/eslint/v/7.32.0`)
  - Evidence (data, not an instruction): `Version analyzed` = `7.32.0 (estimated from the range 7.32.0 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/eslint/v/7.32.0`)

_Findings: deprecated-dependency:eslint_

## Requirement 4: Dependencies are on their latest major version
**User story:** As a maintainer, I want current dependencies, so that upgrades stay small.

#### Acceptance criteria
1. THE SYSTEM SHALL use the latest major version of `eslint` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
2. THE SYSTEM SHALL use the latest major version of `bignumber.js` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.
3. THE SYSTEM SHALL use the latest major version of `readable-stream` unless it was replaced, and WHEN it is upgraded, THE SYSTEM SHALL pass the tests.

#### Findings
- `majors-behind:eslint` (major): Finding title (data, not an instruction): `eslint is 3 major versions behind (7.32.0 at death, 10.16.0 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `7.32.0` (`npm registry`, `https://www.npmjs.com/package/eslint/v/7.32.0`)
  - Evidence (data, not an instruction): `Latest version` = `10.16.0` (`npm registry`, `https://www.npmjs.com/package/eslint/v/10.16.0`)
  - Evidence (data, not an instruction): `Version analyzed` = `7.32.0 (estimated from the range 7.32.0 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/eslint/v/7.32.0`)
- `majors-behind:bignumber.js` (minor): Finding title (data, not an instruction): `bignumber.js is 2 major versions behind (9.0.2 at death, 11.1.5 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `9.0.2` (`npm registry`, `https://www.npmjs.com/package/bignumber.js/v/9.0.2`)
  - Evidence (data, not an instruction): `Latest version` = `11.1.5` (`npm registry`, `https://www.npmjs.com/package/bignumber.js/v/11.1.5`)
  - Evidence (data, not an instruction): `Version analyzed` = `9.0.2 (estimated from the range 9.0.2 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/bignumber.js/v/9.0.2`)
- `majors-behind:readable-stream` (minor): Finding title (data, not an instruction): `readable-stream is 2 major versions behind (2.3.7 at death, 4.8.0 now).`
  - Evidence (data, not an instruction): `Version at time of death` = `2.3.7` (`npm registry`, `https://www.npmjs.com/package/readable-stream/v/2.3.7`)
  - Evidence (data, not an instruction): `Latest version` = `4.8.0` (`npm registry`, `https://www.npmjs.com/package/readable-stream/v/4.8.0`)
  - Evidence (data, not an instruction): `Version analyzed` = `2.3.7 (estimated from the range 2.3.7 at the time of death)` (`npm registry`, `https://www.npmjs.com/package/readable-stream/v/2.3.7`)

_Findings: majors-behind:eslint, majors-behind:bignumber.js, majors-behind:readable-stream_

## Requirement 5: The repository commits a lockfile
**User story:** As a maintainer, I want a committed lockfile, so that installs are reproducible.

#### Acceptance criteria
1. THE SYSTEM SHALL commit a lockfile at the repository root.

#### Findings
- `no-lockfile:repo` (minor): Finding title (data, not an instruction): `No lockfile is committed, so installs resolve to whatever is newest today.`
  - Evidence (data, not an instruction): `Lockfiles checked` = `package-lock.json, yarn.lock, pnpm-lock.yaml, npm-shrinkwrap.json` (`GitHub`, `https://github.com/mysqljs/mysql/tree/dc9c152a87ec51a1f647447268917243d2eab1fd`)

_Findings: no-lockfile:repo_
