import { OLDEST_LISTED_NODE_MAJOR, assessNodeTarget } from '../node-target.js';
import type { DetectContext, Evidence, Finding } from '../types.js';
import { ENDOFLIFE, GITHUB, fileUrl, item } from './shared.js';

export { OLDEST_LISTED_NODE_MAJOR };

const SOURCE_FILE = { 'engines.node': 'package.json', '.nvmrc': '.nvmrc', '.travis.yml': '.travis.yml' } as const;
const ENDOFLIFE_URL = 'https://endoflife.date/nodejs';

/** The evidence item that shows where the target was declared; shared with `obsolete-node-floor`. */
export function declaredItem(evidence: Evidence, source: keyof typeof SOURCE_FILE, declared: string) {
  return item(`Declared in ${source}`, declared, GITHUB, fileUrl(evidence, SOURCE_FILE[source]));
}

/**
 * Reports `runtime-eol` only when the declared Node target excludes every supported release line. A range that
 * current Node still satisfies, even with an old minimum, is `obsolete-node-floor` instead.
 */
export function detect(evidence: Evidence, ctx: DetectContext): Finding[] {
  const a = assessNodeTarget(evidence, ctx.now);
  if (a === null || a.kind !== 'runtime-eol') return [];
  const { target } = a;
  const declared = declaredItem(evidence, target.source, target.declared);

  let title: string;
  if (target.source === 'engines.node') {
    title = `No supported Node.js release satisfies the declared range; its minimum, Node.js ${target.cycle}, reached end of life${a.eolDate === null ? ' by 2016' : ` on ${a.eolDate.slice(0, 10)}`}.`;
  } else if (target.source === '.travis.yml') {
    title = 'Every Node.js version in .travis.yml has reached end of life.';
  } else {
    title = `Node.js ${target.cycle}, the version this repository targets, reached end of life${a.eolDate === null ? ' by 2016' : ` on ${a.eolDate.slice(0, 10)}`}.`;
  }

  const proof =
    a.supported !== null
      ? item('Supported Node.js release lines', a.supported.length === 0 ? 'none listed' : a.supported.join(', '), ENDOFLIFE, ENDOFLIFE_URL)
      : null;
  const statement = item(
    `Node.js ${target.cycle} end of life`,
    a.eolDate ?? 'Node.js 0.x and io.js 1-3 reached end of life by 2016; endoflife.date lists Node.js 4 and later',
    ENDOFLIFE,
    ENDOFLIFE_URL,
  );
  return [{ id: 'runtime-eol:repo', kind: 'runtime-eol', severity: 'major', title, evidence: [declared, statement, ...(proof === null ? [] : [proof])], deduction: 0 }];
}
