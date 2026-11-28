import { buildKit } from './build-kit.js';
import type { KitInput } from '../test-arbitraries.js';

export type ParsedTask = { n: number; title: string; text: string; findingIds: string[]; requirements: number[] };

/** Parses a generated tasks.md: top-level `- [ ] N. Title` items, each with its indented block. */
export function parseTasks(markdown: string): ParsedTask[] {
  const tasks: ParsedTask[] = [];
  let current: { n: number; title: string; lines: string[] } | null = null;
  const flush = (): void => {
    if (current === null) return;
    const text = current.lines.join('\n');
    const ids = /^ {2}- _Findings: (.*)_$/m.exec(text)?.[1];
    const reqs = /^ {2}- _Requirements: (.*)_$/m.exec(text)?.[1];
    tasks.push({
      n: current.n,
      title: current.title,
      text,
      findingIds: ids === undefined ? [] : ids.split(', '),
      requirements: reqs === undefined ? [] : reqs.split(', ').map(Number),
    });
  };
  for (const line of markdown.split('\n')) {
    const m = /^- \[ \] (\d+)\. (.*)$/.exec(line);
    if (m !== null) {
      flush();
      current = { n: Number(m[1]), title: m[2] as string, lines: [] };
    } else if (current !== null) {
      current.lines.push(line);
    }
  }
  flush();
  return tasks;
}

export const kitFor = ({ autopsy, options }: KitInput) => buildKit(autopsy, options);

/** Requirement numbers declared by `## Requirement N:` headings. */
export const requirementNumbers = (markdown: string): number[] =>
  [...markdown.matchAll(/^## Requirement (\d+):/gm)].map((m) => Number(m[1]));
