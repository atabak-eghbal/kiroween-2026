import { nodeTarget } from '../node-target.js';
import type { DetectContext, Evidence, Finding } from '../types.js';
import { ENDOFLIFE, GITHUB, fileUrl, item } from './shared.js';

const SOURCE_FILE = { 'engines.node': 'package.json', '.nvmrc': '.nvmrc', '.travis.yml': '.travis.yml' } as const;

/**
 * endoflife.date lists Node.js 4 and later only. Every older release (Node 0.x, io.js 1-3) reached end of life by
 * 2016, so a declared target below 4 is end of life without a cycle lookup, even when the cycle data is unknown.
 */
export const OLDEST_LISTED_NODE_MAJOR = 4;

export function detect(evidence: Evidence, ctx: DetectContext): Finding[] {
  const target = nodeTarget(evidence);
  if (target === null || target.unconstrained) return [];
  const declared = item(`Declared in ${target.source}`, target.declared, GITHUB, fileUrl(evidence, SOURCE_FILE[target.source]));

  if (target.major < OLDEST_LISTED_NODE_MAJOR) {
    return [
      {
        id: 'runtime-eol:repo',
        kind: 'runtime-eol',
        severity: 'major',
        title: `Node.js ${target.cycle}, the version this repository targets, reached end of life by 2016.`,
        evidence: [
          declared,
          item(
            `Node.js ${target.cycle} end of life`,
            'Node.js 0.x and io.js 1-3 reached end of life by 2016; endoflife.date lists Node.js 4 and later',
            ENDOFLIFE,
            'https://endoflife.date/nodejs',
          ),
        ],
        deduction: 0,
      },
    ];
  }

  if ('unknown' in evidence.nodeCycles) return [];
  const cycle = evidence.nodeCycles.find((c) => c.cycle === target.cycle);
  if (cycle === undefined || cycle.eol === false || Date.parse(cycle.eol) > ctx.now.getTime()) return [];

  return [
    {
      id: 'runtime-eol:repo',
      kind: 'runtime-eol',
      severity: 'major',
      title: `Node.js ${target.cycle}, the version this repository targets, reached end of life on ${cycle.eol.slice(0, 10)}.`,
      evidence: [
        declared,
        item(`Node.js ${target.cycle} end of life`, cycle.eol, ENDOFLIFE, 'https://endoflife.date/nodejs'),
      ],
      deduction: 0,
    },
  ];
}
