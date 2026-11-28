---
inclusion: fileMatch
fileMatchPattern: ["src/web/**"]
---

# Design system: "the coroner's office"

The spooky layer must make the report faster to read. Severity, verdict and time of death are visible within
two seconds of the page loading.

## Layout metaphor
- Dark candlelit room (page background) with the **death certificate** as a light paper document in the center.
- The certificate reads top to bottom: name of the deceased (owner/repo), time of death and age, verdict stamp,
  revivability score with breakdown, ranked causes of death, then evidence tables.
- Causes of death are cards sorted by severity; each card states the problem in one plain sentence, then evidence.

## Tokens (CSS variables on `:root`)
| Token | Value | Use |
|---|---|---|
| `--night` | `#0d0b12` | page background |
| `--fog` | `#1b1824` | panels on the dark background |
| `--paper` | `#efe7d6` | certificate background |
| `--ink` | `#231f1a` | text on paper |
| `--bone` | `#e9e4da` | text on dark |
| `--candle` | `#f2a541` | primary action, focus ring |
| `--ecto` | `#5fd39a` | healthy / revived / passing |
| `--blood` | `#c2413b` | critical severity |
| `--rust` | `#c9772f` | major severity |
| `--moss` | `#8a8f5a` | minor severity |
Check WCAG AA contrast for every text/background pair you introduce.

## Typography
- Display (headings, verdict stamp): "IM Fell English" from Google Fonts. Headings only.
- Body: "Inter". Versions, package names and dates: "JetBrains Mono".

## Motion
- One signature moment: the verdict stamp lands on the certificate (scale + slight rotation, 300 ms).
- Subtle candle flicker on the background only. Everything respects `prefers-reduced-motion: reduce`.
- No jump scares, no sounds, no motion that delays reading data.

## Rules
- Works at 1440, 1280 and 400 px wide with no horizontal scroll.
- Every interactive element is keyboard reachable with a visible `--candle` focus ring.
- Spooky wording is allowed in headings and labels ("Cause of death"), never in numbers or in the explanation line.
- **Mischief that guides**: errors get a playful headline, then one plain sentence saying what happened and a clear
  next action (e.g. headline "This repo has crossed over… or never existed.", then "It is private or does not exist.
  Paste a public GitHub URL."). A small spirit-guide ghost may point to the next step (for example, the revival kit
  download). It never covers data, and its animation stops under reduced motion.
- Every number on screen comes from the autopsy data, never hard-coded.
- Loading state: a short séance sequence that lists sources as they respond ("Consulting the npm registry...").
