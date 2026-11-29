# Design: try-revived

## Overview
```mermaid
flowchart LR
  P[package.json: handlebars-layouts#ee2107b + handlebars] --> D[web/revived/demo.ts pure render]
  D --> C[web/components/RevivedDemo.tsx]
  R[RESURRECTIONS] --> C
  C --> L[routes/Landing.tsx after Raised from the dead]
```
`demo.ts` creates an isolated Handlebars environment (`Handlebars.create()`), registers the helpers with
`layouts.register`, registers one `layout` partial and compiles the page template once. `renderDemo({ title, body })`
returns an HTML document string. The component puts the string in `<iframe srcdoc sandbox="">`.

## Decisions
- Handlebars `{{x}}` escapes `& < > " ' \` =`; the demo never uses `{{{x}}}` for user text.
- The srcdoc also carries `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'` as defence in depth.
- Caps: title 80 characters, body 400 characters, counted in code points.
- Handlebars compiles templates with `new Function`; this runs in the parent page on fixed template text only, user text is data.
- The dependency is a git dependency, pinned to the commit. The lockfile resolves over https so hosted builds need no SSH key.

## Correctness properties
- **Property 1 (escaping):** for any title and body text, the parsed output has the same element structure as the output for plain text, and its title and body text equal the capped input. Validates 3.1, 3.2.
- **Property 2 (cap):** `cap(s, n)` is a prefix of `s` with at most `n` code points. Validates 3.2.
- **Property 3 (determinism):** the same input renders the same HTML. Validates 2.4.
- **Example:** the default input renders the expected document through the revived `extend` and `content` helpers. Validates 2.4, 2.7.
- **Example:** the panel text, links and sandbox come from the resurrection data. Validates 2.5, 4.1 to 4.5.

## Layout
```
src/web/revived/demo.ts                 renderDemo, caps, templates, REVIVED_COMMIT
src/web/revived/handlebars-layouts.d.ts module types for the untyped fork
src/web/components/RevivedDemo.tsx      "Try the revived library" panel
```
