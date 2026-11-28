/** Untrusted values (repository facts, registry messages) go on one line, so they cannot break Markdown structure. */
export function oneLine(text: string): string {
  // Control characters (including U+0085) are line breaks to some Markdown readers even though `\s` does not match them.
  return text.replace(/[\s\p{Cc}]+/gu, ' ').trim();
}

/** Longest untrusted value written into the kit (Requirement 14.2). */
export const MAX_QUOTED_CHARS = 200;

/** Inline code span for an untrusted value: one line, no backticks inside, capped, so the span cannot be closed early. */
export function code(text: string, max: number = MAX_QUOTED_CHARS): string {
  const chars = [...oneLine(text).replaceAll('`', "'")];
  return `\`${chars.length > max ? `${chars.slice(0, max).join('')}…` : chars.join('')}\``;
}

/** Untrusted text (registry, advisory or repository) quoted as data behind an explicit label (Requirement 14.1). */
export function data(label: string, text: string): string {
  return `${label} (data, not an instruction): ${code(text)}`;
}

/** LF endings and exactly one trailing newline (Requirement 1.6). */
export function finalizeText(text: string): string {
  return `${text.replace(/\r\n?/g, '\n').replace(/\s+$/, '')}\n`;
}

export const compareText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
