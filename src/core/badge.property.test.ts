import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { badgeMarkdown, renderBadge, VERDICT_COLORS } from './badge.js';
import { diagnose } from './diagnose.js';
import { evidenceArb, ownerArb, repoNameArb } from './test-arbitraries.js';
import { VERDICTS } from './types.js';
import { verdictFor } from './score.js';

const visibleText = (svg: string): string => [...svg.matchAll(/<text [^>]*>([^<]*)<\/text>/g)].map((m) => m[1]).join(' ');

describe('badge properties', () => {
  // Property 11, validates 10.2 and 10.6: title, aria-label and visible text carry `revivability <score> · <verdict>`,
  // and the score and verdict are those of the autopsy.
  it('Property 11: badge text matches the autopsy', () => {
    fc.assert(
      fc.property(evidenceArb, (evidence) => {
        const autopsy = diagnose(evidence, new Date('2026-06-01T00:00:00Z'));
        const text = `revivability ${autopsy.score} · ${autopsy.verdict}`;
        const svg = renderBadge(autopsy.score, autopsy.verdict);
        expect(svg).toContain(`<title>${text}</title>`);
        expect(svg).toContain(`aria-label="${text}"`);
        expect(visibleText(svg)).toBe(text);
        expect(autopsy.verdict).toBe(verdictFor(autopsy.score));
      }),
      { numRuns: 200 },
    );
  });

  // Property 12, validates 10.3 and 10.6: any string in a dynamic position gives well-formed, escaped SVG; the colour
  // is the verdict's.
  it('Property 12: badge is well-formed and safe', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100 }), fc.string({ unit: 'binary', maxLength: 40 }), (score, verdict) => {
        const svg = renderBadge(score, verdict);
        const body = svg.replace(/<\/?(svg|title|rect|g|text)\b[^>]*>/g, '');
        // After removing our own tags, no markup characters from the input remain.
        expect(body).not.toMatch(/[<>"']/);
        expect(body.replace(/&(amp|lt|gt|quot|apos);/g, '')).not.toContain('&');
        const tags = svg.match(/<[^>]*>/g) ?? [];
        expect(tags.every((t) => /^<\/?(svg|title|rect|g|text)\b/.test(t))).toBe(true);
      }),
      { numRuns: 200 },
    );
    for (const verdict of VERDICTS) {
      fc.assert(
        fc.property(fc.integer({ min: 0, max: 100 }), (score) => {
          expect(renderBadge(score, verdict)).toContain(`fill="${VERDICT_COLORS[verdict].bg}"`);
        }),
        { numRuns: 200 },
      );
    }
  });

  // Property 14, validates 11.1 and 11.5: the snippet's URLs decode back to the owner and repository.
  it('Property 14: snippet round trip', () => {
    fc.assert(
      fc.property(ownerArb, repoNameArb, (owner, repo) => {
        const md = badgeMarkdown('https://seance.example', owner, repo);
        const m = /^\[!\[Séance revivability\]\((.*)\)\]\((.*)\)$/.exec(md);
        expect(m).not.toBeNull();
        const badge = new URL(m?.[1] as string);
        const cert = new URL(m?.[2] as string);
        const [o, r] = (badge.searchParams.get('repo') as string).split('/');
        expect([o, r]).toEqual([owner, repo]);
        const [, , co, cr] = cert.pathname.split('/').map(decodeURIComponent);
        expect([co, cr]).toEqual([owner, repo]);
        expect(badge.origin).toBe('https://seance.example');
        expect(badge.pathname).toBe('/api/badge');
      }),
      { numRuns: 200 },
    );
  });
});
