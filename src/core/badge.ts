import type { Verdict } from './types.js';

// Design-system tokens (.kiro/steering/design-system.md). Text colours are chosen to pass WCAG AA (4.5:1); badge.test.ts checks it.
export const NIGHT = '#0d0b12';
export const FOG = '#1b1824';
export const PAPER = '#efe7d6';
export const BONE = '#e9e4da';
export const UNKNOWN_BG = '#4a4658';

export const VERDICT_COLORS: Record<Verdict, { bg: string; text: string }> = {
  Sleeping: { bg: '#5fd39a', text: NIGHT }, // --ecto
  Dead: { bg: '#8a8f5a', text: NIGHT }, // --moss
  'Long dead': { bg: '#c9772f', text: NIGHT }, // --rust
  Fossilized: { bg: '#c2413b', text: '#ffffff' }, // --blood; paper text is only 4.0:1 on it
};

const HEIGHT = 20;
const CHAR_WIDTH = 6.6; // fixed estimate so the output is deterministic and needs no font measurement
const PADDING = 12;

export function escapeXml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

const LABEL = 'revivability';

export function badgeText(score: number, verdict: string): string {
  return `${LABEL} ${score} · ${verdict}`;
}

const textWidth = (text: string): number => Math.ceil([...text].length * CHAR_WIDTH) + PADDING;

function svg(label: string, value: string, valueBg: string, valueText: string, full: string): string {
  const labelW = textWidth(label);
  const valueW = textWidth(value);
  const width = labelW + valueW;
  const title = escapeXml(full);
  const mid = (x: number, w: number): number => x + w / 2;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${HEIGHT}" viewBox="0 0 ${width} ${HEIGHT}" role="img" aria-label="${title}">`,
    `<title>${title}</title>`,
    `<rect width="${labelW}" height="${HEIGHT}" fill="${FOG}"/>`,
    `<rect x="${labelW}" width="${valueW}" height="${HEIGHT}" fill="${valueBg}"/>`,
    `<g font-family="Verdana,Geneva,sans-serif" font-size="11" text-anchor="middle">`,
    `<text x="${mid(0, labelW)}" y="14" fill="${BONE}">${escapeXml(label)}</text>`,
    `<text x="${mid(labelW, valueW)}" y="14" fill="${valueText}">${escapeXml(value)}</text>`,
    `</g>`,
    `</svg>`,
    '',
  ].join('\n');
}

export function renderBadge(score: number, verdict: string): string {
  const colors = Object.hasOwn(VERDICT_COLORS, verdict) ? VERDICT_COLORS[verdict as Verdict] : { bg: UNKNOWN_BG, text: BONE };
  return svg(LABEL, `${score} · ${verdict}`, colors.bg, colors.text, badgeText(score, verdict));
}

export function unknownBadge(): string {
  return svg(LABEL, 'unknown', UNKNOWN_BG, BONE, `${LABEL} · unknown`);
}

export function badgeMarkdown(origin: string, owner: string, repo: string): string {
  const path = `${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  return `[![Séance revivability](${origin}/api/badge?repo=${path})](${origin}/r/${path})`;
}
