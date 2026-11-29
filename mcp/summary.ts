import type { Autopsy } from '../src/core/types.js';

const MAX_TITLE_CHARS = 200;

/** Registry and repository text is untrusted: one line, bounded, so it reads as data in the summary. */
function oneLine(text: string, max = MAX_TITLE_CHARS): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

/** Plain-text summary: verdict, score and the first three findings (the engine already ranks them). */
export function summarize(autopsy: Autopsy): string {
  const name = `${autopsy.repo.owner}/${autopsy.repo.name}`;
  const lines = [
    `Autopsy of ${name}: ${autopsy.verdict}, revivability ${autopsy.score}/100.`,
    `Time of death: ${autopsy.timeOfDeath.slice(0, 10)} (${autopsy.ageDays} days ago). Package manager: ${autopsy.packageManager}.`,
  ];
  if (autopsy.unknownSections.length > 0) lines.push(`Unknown sections (a data source failed): ${autopsy.unknownSections.join(', ')}.`);
  const top = autopsy.findings.slice(0, 3);
  if (top.length === 0) lines.push('No causes of death found.');
  else {
    lines.push('Top causes of death:');
    top.forEach((finding, index) => {
      const url = finding.evidence[0]?.url ?? '';
      lines.push(`${index + 1}. [${finding.severity}] ${oneLine(finding.title)} Evidence: ${url}`);
    });
  }
  return lines.join('\n');
}
