# Design: landing-v2

## Components
- `routes/Landing.tsx`: new hero copy; `<ProofStrip />` directly under the form; ghost visible at all widths (beside
  the form from `sm`, below it and right-aligned on mobile).
- `components/ProofStrip.tsx`: reads `RESURRECTIONS[0]`; Node major through `semver.coerce` (no hand parsing).
- `kit/KitDownload.tsx`: button, status, confirmation and failure, extracted from `KitPanel`. `KitPanel` and the
  certificate summary both use it with their own label, so each instance has its own state.
- `components/Certificate.tsx`: summary gets `<KitDownload label="Download the Kiro revival kit" />` under the
  stamp; score block relabeled; era columns labeled "estimated from publish dates".
- `components/SearchForm.tsx`: invalid input shows headline (from `guidanceFor(<error code>)`, see the
  `autopsy-core` error table), sentence, next action and the example under the field. The compact form (certificate page, no hero ghost) also shows the ghost inside the block.

## Zero-floor line
`rawTotal = sum(finding.deduction) + agePenalty`. Always: "The heuristic never drops below 0." When `score === 0`:
"Deductions add up to −{rawTotal}, so it stops at 0."
