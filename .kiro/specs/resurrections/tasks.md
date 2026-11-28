# Implementation plan: resurrections

- [x] 1. Loader
  - [x] 1.1 `src/web/resurrections.ts`: `ResurrectionSchema`, `parseResurrection`, sorted `RESURRECTIONS` bundled with
    `import.meta.glob`; errors name the file.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5_
  - [x] 1.2 Property tests for Properties 1, 2 and 5.
    - _Requirements: 1.2, 1.3, 1.4, 1.5_

- [x] 2. Claims integrity
  - [x] 2.1 `src/web/resurrections.test.ts`: score, verdict and findings count equal the expected autopsy; `testsAfter`
    equals `after.test.passing`; evidence snapshot exists; after run is green (Property 4).
    - _Requirements: 4.2, 4.3, 4.4, 4.5_

- [x] 3. Section
  - [x] 3.1 `src/web/components/Resurrections.tsx`: before card, after card, first-attempt line, empty list renders nothing.
    - _Requirements: 2.1, 2.3, 2.4, 2.5, 2.6, 2.7, 4.1, 5.1, 5.5_
  - [x] 3.2 Component tests and Property 3.
    - _Requirements: 2.3, 2.4, 2.5, 2.7, 4.1_

- [x] 4. Landing page
  - [x] 4.1 Mount the section below the recorded certificate; `?autopsy=` selects the certificate; switcher writes it;
    scroll into view on change; `kriskowal/q` stays the default.
    - _Requirements: 2.1, 2.2, 3.1, 3.2, 3.3_
  - [x] 4.2 Landing test: switcher lists `shannonmoeller/handlebars-layouts`; default is `kriskowal/q`; the parameter
    selects the other certificate.
    - _Requirements: 2.2, 3.1, 3.2_

- [x] 5. Docs and checks
  - [x] 5.1 Update `structure.md` with `fixtures/resurrections/`, `src/web/resurrections.ts` and the component.
    - _Requirements: 1.1_
  - [x] 5.2 Manual check at 1440, 1280 and 400 px: no horizontal scroll, keyboard focus ring on every link, no motion.
    - _Requirements: 5.2, 5.3, 5.4_
  - [x] 5.3 `npm run typecheck`, `lint`, `test`, `fixtures:check` and `build` pass.
    - _Requirements: 4.2, 4.3_
