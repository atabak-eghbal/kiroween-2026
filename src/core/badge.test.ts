import { describe, expect, it } from 'vitest';
import { badgeMarkdown, badgeText, BONE, escapeXml, renderBadge, UNKNOWN_BG, unknownBadge, VERDICT_COLORS } from './badge.js';
import { VERDICTS } from './types.js';

function luminance(hex: string): number {
  const channel = (i: number): number => {
    const c = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe('badge', () => {
  it('names the score and verdict', () => {
    expect(badgeText(62, 'Dead')).toBe('revivability 62 · Dead');
    const svg = renderBadge(62, 'Dead');
    expect(svg).toContain('<title>revivability 62 · Dead</title>');
    expect(svg).toContain('aria-label="revivability 62 · Dead"');
    expect(svg).toContain('role="img"');
  });

  it('colours each verdict with its design-system token', () => {
    expect(VERDICT_COLORS.Sleeping.bg).toBe('#5fd39a'); // --ecto
    expect(VERDICT_COLORS.Dead.bg).toBe('#8a8f5a'); // --moss
    expect(VERDICT_COLORS['Long dead'].bg).toBe('#c9772f'); // --rust
    expect(VERDICT_COLORS.Fossilized.bg).toBe('#c2413b'); // --blood
    for (const verdict of VERDICTS) expect(renderBadge(10, verdict)).toContain(`fill="${VERDICT_COLORS[verdict].bg}"`);
  });

  it('meets WCAG AA contrast (4.5:1) for every text and background pair', () => {
    for (const verdict of VERDICTS) {
      expect(contrast(VERDICT_COLORS[verdict].bg, VERDICT_COLORS[verdict].text), verdict).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast('#1b1824', BONE)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(UNKNOWN_BG, BONE)).toBeGreaterThanOrEqual(4.5);
  });

  it('renders the grey unknown badge', () => {
    const svg = unknownBadge();
    expect(svg).toContain('<title>revivability · unknown</title>');
    expect(svg).toContain(`fill="${UNKNOWN_BG}"`);
  });

  it('is byte-identical for the same input', () => {
    expect(renderBadge(30, 'Long dead')).toBe(renderBadge(30, 'Long dead'));
  });

  it('escapes XML special characters', () => {
    expect(escapeXml(`<a href="x">&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&apos;&lt;/a&gt;');
  });

  it('builds the README snippet', () => {
    expect(badgeMarkdown('https://seance.example', 'kriskowal', 'q')).toBe(
      '[![Séance revivability](https://seance.example/api/badge?repo=kriskowal/q)](https://seance.example/r/kriskowal/q)',
    );
  });
});
