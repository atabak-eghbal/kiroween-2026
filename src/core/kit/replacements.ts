import type { Replacement } from './types.js';

/** Small on purpose: only well-known dead packages with a migration path we are confident about. */
export const REPLACEMENTS: Readonly<Record<string, Replacement>> = Object.freeze({
  request: {
    to: 'native `fetch` (or `undici` for streams and agents)',
    hint: 'Replace `request(opts, cb)` with `await fetch(url, init)`; check redirects, timeouts and streaming.',
  },
  'request-promise': {
    to: 'native `fetch`',
    hint: 'Same as `request`: use `await fetch(url, init)` and drop the promise wrapper.',
  },
  'node-sass': {
    to: '`sass`',
    hint: 'Same API for most uses; change the import and drop the native build steps.',
  },
  tslint: {
    to: '`eslint` with `typescript-eslint`',
    hint: 'Migrate the rules with `tslint-to-eslint-config`.',
  },
});

/** Own-property lookup, so names like `constructor` or `__proto__` never hit the prototype. */
export function lookupReplacement(table: Readonly<Record<string, Replacement>>, name: string): Replacement | undefined {
  return Object.hasOwn(table, name) ? table[name] : undefined;
}
