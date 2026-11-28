import type { DetectContext, Evidence, Finding } from '../types.js';
import { NPM, item, npmUrl, registryName } from './shared.js';

export function detect(_evidence: Evidence, ctx: DetectContext): Finding[] {
  return ctx.dependencies
    .filter((dep) => dep.status === 'missing')
    .map((dep) => ({
      id: `missing-dependency:${dep.name}`,
      kind: 'missing-dependency' as const,
      severity: 'critical' as const,
      title: `${dep.name} is no longer in the npm registry.`,
      package: dep.name,
      evidence: [
        item(`${registryName(dep) ?? dep.name} lookup`, 'The registry answered 404: unpublished or never existed.', NPM, npmUrl(registryName(dep) ?? dep.name)),
      ],
      deduction: 0,
    }));
}
