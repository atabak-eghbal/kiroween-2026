---
inclusion: always
---

# Product: Séance

Séance performs an autopsy on an abandoned GitHub repository and hands back a revival kit that Kiro uses to bring
it back to life.

## Users
- Engineers who inherit or depend on an abandoned open-source package and must decide: fork and revive, replace,
  or accept the risk.
- Open-source adopters looking for projects worth reviving.

## Core flow
1. The user pastes a GitHub repository URL (npm ecosystem only in v1).
2. Séance gathers evidence from free public data: GitHub, the npm registry, OSV.dev and endoflife.date.
3. A deterministic engine turns the evidence into a **death certificate**: time of death, verdict, revivability
   score with its breakdown, and ranked causes of death, each backed by evidence with a source link.
4. Séance generates a **revival kit**: a `.kiro/` folder (spec, hooks, steering) for the dead repository.
5. The user opens the dead repository with the kit in Kiro, and Kiro performs the revival.

## Product principles
- **Evidence over opinion.** Every finding cites the data it came from and links to the source. No LLM makes a
  decision inside the app.
- **Deterministic.** The same evidence always produces the same certificate.
- **Partial results beat errors.** If one data source fails, show what we know and mark the rest as unknown.
- **The theme serves the function.** Spooky language and visuals must make the report faster to read (severity,
  verdict, time of death), never hide data or slow the user down.
- **Works on first click.** The landing page shows a recorded autopsy that needs no network calls.

## Vocabulary (use consistently in UI and code)
| Term | Meaning |
|---|---|
| Autopsy | The full analysis of one repository |
| Evidence | Raw facts fetched from data sources, stored as a snapshot |
| Time of death | Date of the last commit on the default branch |
| Era-resolved version | The highest version satisfying a dependency's range that was published on or before the time of death |
| Finding / cause of death | One problem the engine detected, with severity and evidence |
| Revivability score | 0-100; higher means easier to revive |
| Verdict | A label derived from the score band |
| Revival kit | The generated `.kiro/` folder for the dead repository |

## Out of scope (v1)
Ecosystems other than npm, private repositories, accounts, opening pull requests, running builds on our servers.
