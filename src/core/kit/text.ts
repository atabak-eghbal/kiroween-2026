/** Untrusted values (repository facts, registry messages) go on one line, so they cannot break Markdown structure. */
export function oneLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** Inline code span for an untrusted value: no backticks inside, so the span cannot be closed early. */
export function code(text: string): string {
  return `\`${oneLine(text).replaceAll('`', "'")}\``;
}

/** LF endings and exactly one trailing newline (Requirement 1.6). */
export function finalizeText(text: string): string {
  return `${text.replace(/\r\n?/g, '\n').replace(/\s+$/, '')}\n`;
}

export const compareText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
