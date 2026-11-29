# Requirements: try-revived

## Introduction
Judge-score research, item 2. A judge should be able to try the REVIVED library on the landing page, not only read
about it. The landing page features the handlebars-layouts autopsy and runs the revived fork live in the browser.
Changes are in `src/web/`, `package.json` and docs. Nothing changes in `src/core/`, `src/sources/` or `api/`, and
recorded fixtures stay as they are.

## Requirement 1: Featured certificate
1. THE SYSTEM SHALL show `shannonmoeller/handlebars-layouts` as the default recorded certificate on the landing page.
2. THE SYSTEM SHALL keep `kriskowal/q` in the recorded-autopsy switcher.
3. THE SYSTEM SHALL keep the proof strip directly under the form.

## Requirement 2: Live demo of the revived fork
1. THE SYSTEM SHALL show a "Try the revived library" panel directly after the "Raised from the dead" section.
2. THE SYSTEM SHALL show the layout and page templates (`{{#extend "layout"}}`, `{{#content "title"}}`, `{{#content "body"}}`) as text.
3. THE SYSTEM SHALL offer a "Page title" input and a "Body" input, each capped in length.
4. WHEN the user edits either input, THE SYSTEM SHALL render the resulting HTML with handlebars-layouts in the browser and show it in an iframe.
5. THE SYSTEM SHALL render the iframe through `srcdoc` with a `sandbox` attribute that grants no permissions (no scripts).
6. THE SYSTEM SHALL make no network call for the demo.
7. THE SYSTEM SHALL run the library from the revived fork pinned to commit `ee2107b` (dependency in `package.json`).

## Requirement 3: Escaping
1. THE SYSTEM SHALL HTML-escape user text, so that any text typed into the inputs appears as text and never as markup.
2. THE SYSTEM SHALL cut input longer than the cap before rendering.

## Requirement 4: Honesty and links
1. THE SYSTEM SHALL say "Running handlebars-layouts from the revived fork (commit ee2107b) in your browser".
2. THE SYSTEM SHALL say that the demo runs the revived code, not the original.
3. THE SYSTEM SHALL state that the original crashed on install on Node 24, using the Node major, exit code and test error of the resurrection file.
4. THE SYSTEM SHALL link the fork, its CI run and the recorded autopsy, using the resurrection file.
5. IF there is no resurrection for handlebars-layouts, THEN THE SYSTEM SHALL render no panel.

## Requirement 5: Accessibility and checks
1. Layouts SHALL have no horizontal scroll at 1440, 1280 and 400 px.
2. Every control and link SHALL be keyboard reachable with the visible focus ring; the iframe SHALL have a title.
3. THE SYSTEM SHALL add no animation to the panel, so reduced motion needs no special case.
4. The bundle size increase SHALL be reported.
