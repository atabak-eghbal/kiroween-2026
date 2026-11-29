# Requirements: landing-v2

## Introduction
Judge round 1, batch 1. Three independent judges found that the differentiator (Kiro performs the revival from a
generated kit) is hidden: the hero sells a report, the proof sits about 3,300 px down, and the kit download comes
after every finding. This slice changes copy and layout in `src/web/` only. It builds on `autopsy-core`,
`revival-kit` and `resurrections`, and changes nothing in `src/core/`, `src/sources/` or `api/`.

## Requirement 1: Hero names the user, the payoff and Kiro
1. THE SYSTEM SHALL show the headline "Inherited an abandoned npm dependency?" on the landing page.
2. THE SYSTEM SHALL show the subline "Séance performs an autopsy from public data, then hands Kiro a revival plan."
3. THE SYSTEM SHALL label the landing input "GitHub repository or npm package" (changed by `autopsy-core` task 13).

## Requirement 2: Proof strip under the form
1. THE SYSTEM SHALL render, directly under the form, a compact strip built only from `fixtures/resurrections` data:
   repository, Node major version of the failing run, the exact test error, the passing test count out of the
   total, and "green CI" only when the CI conclusion is `success` and both exit codes are 0.
2. THE SYSTEM SHALL link "Open recorded autopsy" (to the recorded certificate), "Revived fork" and "Green CI run".
3. IF there are no resurrections, THEN THE SYSTEM SHALL render no strip.
4. THE SYSTEM SHALL keep the "Raised from the dead" section where it is.

## Requirement 3: Kit download in the certificate summary
1. THE SYSTEM SHALL show a "Download the Kiro revival kit" button in the summary block, directly under the verdict
   stamp and above the score, on live and recorded certificates.
2. THE SYSTEM SHALL keep the existing "The revival kit" panel below the findings, unchanged in behavior.
3. WHEN evidence is incomplete, both buttons SHALL ask for confirmation before downloading.

## Requirement 4: Score wording
1. THE SYSTEM SHALL call the number the "revivability heuristic" and state that a higher value means fewer known
   problems were found.
2. THE SYSTEM SHALL state in one line that the value never drops below 0; WHEN the value is 0, the line SHALL give
   the real deduction total from the data.
3. THE SYSTEM SHALL label every era-resolved version display "estimated from publish dates".

## Requirement 5: The ghost on bad input
1. WHEN the pasted text is not a valid GitHub repository or npm package reference (the grammar of `autopsy-core`
   Requirement 1), THE SYSTEM SHALL show a playful headline, the plain sentence of the error and the valid example
   `github.com/owner/repo` directly under the field, at every width.
2. THE SYSTEM SHALL show the ghost on the landing page at every width, never overlapping the form or the text.

## Requirement 6: Accessibility and checks
1. Layouts SHALL have no horizontal scroll at 1440, 1280 and 400 px; every new control SHALL show the focus ring;
   the ghost animation SHALL stop under `prefers-reduced-motion: reduce`.
2. Every number shown SHALL come from the autopsy or resurrection data.
