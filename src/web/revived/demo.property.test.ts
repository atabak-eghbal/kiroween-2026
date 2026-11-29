// @vitest-environment jsdom
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { BODY_MAX, TITLE_MAX, cap, renderDemo } from './demo.js';

const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html');
const structure = (doc: Document) => Array.from(doc.querySelectorAll('*'), (e) => e.tagName).join(',');

// Hostile fragments mixed with ordinary text; NUL is left out because the HTML parser drops it.
const text = fc
  .array(fc.oneof(fc.string({ unit: 'grapheme-ascii', maxLength: 30 }), fc.constantFrom('<script>', '</title>', '<img src=x onerror=1>', '"><b>', '&amp;', '</main>', '<!--')), { maxLength: 40 })
  .map((parts) => parts.join(''));

describe('renderDemo properties', () => {
  const baseline = structure(parse(renderDemo({ title: 'x', body: 'x' })));

  // Property 1, validates 3.1, 3.2
  it('keeps user text as text: same elements, same capped content', () => {
    fc.assert(
      fc.property(text, text, (title, body) => {
        const doc = parse(renderDemo({ title, body }));
        expect(structure(doc)).toBe(baseline);
        expect(doc.querySelector('h1')?.textContent).toBe(cap(title, TITLE_MAX).replace(/\r\n?/g, '\n'));
        expect(doc.querySelector('main')?.textContent).toBe(cap(body, BODY_MAX).replace(/\r\n?/g, '\n'));
      }),
      { numRuns: 200 },
    );
  });

  // Property 2, validates 3.2
  it('cap returns a prefix of at most max code points', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'binary', maxLength: 200 }), fc.integer({ min: 0, max: 50 }), (s, max) => {
        const out = cap(s, max);
        expect(s.startsWith(out)).toBe(true);
        expect(Array.from(out).length).toBeLessThanOrEqual(max);
      }),
      { numRuns: 200 },
    );
  });

  // Property 3, validates 2.4
  it('renders the same HTML for the same input', () => {
    fc.assert(
      fc.property(text, text, (title, body) => {
        expect(renderDemo({ title, body })).toBe(renderDemo({ title, body }));
      }),
      { numRuns: 200 },
    );
  });
});
