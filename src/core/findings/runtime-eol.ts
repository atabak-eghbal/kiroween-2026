import { nodeTarget } from '../node-target.js';
import type { DetectContext, Evidence, Finding } from '../types.js';
import { ENDOFLIFE, GITHUB, fileUrl, item } from './shared.js';

const SOURCE_FILE = { 'engines.node': 'package.json', '.nvmrc': '.nvmrc', '.travis.yml': '.travis.yml' } as const;

export function detect(evidence: Evidence, ctx: DetectContext): Finding[] {
  if ('unknown' in evidence.nodeCycles) return [];
  const target = nodeTarget(evidence);
  if (target === null) return [];
  const cycle = evidence.nodeCycles.find((c) => c.cycle === target.cycle);
  if (cycle === undefined || cycle.eol === false || Date.parse(cycle.eol) > ctx.now.getTime()) return [];

  return [
    {
      id: 'runtime-eol:repo',
      kind: 'runtime-eol',
      severity: 'major',
      title: `Node.js ${target.cycle}, the version this repository targets, reached end of life on ${cycle.eol.slice(0, 10)}.`,
      evidence: [
        item(`Declared in ${target.source}`, target.declared, GITHUB, fileUrl(evidence, SOURCE_FILE[target.source])),
        item(`Node.js ${target.cycle} end of life`, cycle.eol, ENDOFLIFE, 'https://endoflife.date/nodejs'),
      ],
      deduction: 0,
    },
  ];
}
