import type { DetectContext, Evidence, Finding } from '../types.js';
import { NPM, factsFor, item, npmUrl, registryName, versionItem } from './shared.js';

export function detect(evidence: Evidence, ctx: DetectContext): Finding[] {
  const findings: Finding[] = [];
  for (const dep of ctx.dependencies) {
    if (dep.status !== 'resolved' || dep.version === undefined) continue;
    const facts = factsFor(evidence, dep);
    const message = facts?.versions[dep.version]?.deprecated;
    if (facts === null || message === undefined || message.trim() === '') continue;

    const latestDeprecated = facts.versions[facts.latest]?.deprecated;
    const latestIsDeprecated = latestDeprecated !== undefined && latestDeprecated.trim() !== '';
    const pkg = registryName(dep) ?? dep.name;
    const evidenceItems = [item(`${pkg}@${dep.version} deprecation message`, message, NPM, npmUrl(pkg, dep.version))];
    if (latestIsDeprecated) {
      evidenceItems.push(item(`${pkg}@${facts.latest} (latest) deprecation message`, latestDeprecated, NPM, npmUrl(pkg, facts.latest)));
    }
    evidenceItems.push(versionItem(evidence, dep, pkg));
    findings.push({
      id: `deprecated-dependency:${dep.name}`,
      kind: 'deprecated-dependency',
      severity: latestIsDeprecated ? 'critical' : 'major',
      title: `${dep.name}@${dep.version} is deprecated${latestIsDeprecated ? ', and so is its latest version' : ''}.`,
      package: dep.name,
      evidence: evidenceItems,
      deduction: 0,
    });
  }
  return findings;
}
