---
inclusion: always
---

# Revival policy: `request/request-promise`

You are reviving the abandoned repository `request/request-promise`. The revival spec is in `.kiro/specs/revival/`. Run its
tasks in order, one at a time.

## Rules
- One major upgrade per task. Never combine two major upgrades in one change.
- Keep the public API unchanged: exports, CLI flags and documented options.
- The tests must pass after each task. Verify with `npm install --no-audit --no-fund` and `npm test`.
- Prefer a maintained replacement package over re-implementing its behavior.
- Do not touch files that are unrelated to the task.
- Stop and report when a test fails. Do not start the next task and do not weaken or delete the failing test.

## Verification commands
- Install: `npm install --no-audit --no-fund`
- Test: `npm test`
