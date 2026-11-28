import { assessNodeTarget } from '../node-target.js';
import type { DetectContext, Evidence, Finding } from '../types.js';
import { ENDOFLIFE, item } from './shared.js';
import { declaredItem } from './runtime-eol.js';

/** The range allows a supported Node.js release, but the minimum it declares is end of life (for example `>=0.6.0`). */
export function detect(evidence: Evidence, ctx: DetectContext): Finding[] {
  const a = assessNodeTarget(evidence, ctx.now);
  if (a === null || a.kind !== 'obsolete-node-floor') return [];
  const { target } = a;
  const minimum = `Node ${target.cycle}`;
  const when = a.eolDate === null ? 'long ago' : `on ${a.eolDate.slice(0, 10)}`;
  return [
    {
      id: 'obsolete-node-floor:repo',
      kind: 'obsolete-node-floor',
      severity: 'minor',
      title: `The declared minimum, ${minimum}, reached end of life ${when}; current Node still satisfies the range.`,
      evidence: [
        declaredItem(evidence, target.source, target.declared),
        item(
          `${minimum} end of life`,
          a.eolDate ?? 'Node.js 0.x and io.js 1-3 reached end of life by 2016; endoflife.date lists Node.js 4 and later',
          ENDOFLIFE,
          'https://endoflife.date/nodejs',
        ),
      ],
      deduction: 0,
    },
  ];
}
