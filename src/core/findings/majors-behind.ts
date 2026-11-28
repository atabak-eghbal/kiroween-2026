import * as semver from 'semver';
import type { DetectContext, Evidence, Finding } from '../types.js';
import { NPM, factsFor, item, npmUrl, registryName, versionItem } from './shared.js';

export function detect(evidence: Evidence, ctx: DetectContext): Finding[] {
  const findings: Finding[] = [];
  for (const dep of ctx.dependencies) {
    if (dep.status !== 'resolved' || dep.version === undefined) continue;
    const facts = factsFor(evidence, dep);
    if (facts === null || semver.valid(facts.latest) === null || semver.valid(dep.version) === null) continue;
    const behind = semver.major(facts.latest) - semver.major(dep.version);
    if (behind <= 0) continue;

    const pkg = registryName(dep) ?? dep.name;
    findings.push({
      id: `majors-behind:${dep.name}`,
      kind: 'majors-behind',
      severity: behind >= 3 ? 'major' : 'minor',
      title: `${dep.name} is ${behind} major ${behind === 1 ? 'version' : 'versions'} behind (${dep.version} at death, ${facts.latest} now).`,
      package: dep.name,
      evidence: [
        item('Version at time of death', dep.version, NPM, npmUrl(pkg, dep.version)),
        item('Latest version', facts.latest, NPM, npmUrl(pkg, facts.latest)),
        versionItem(evidence, dep, pkg),
      ],
      deduction: 0,
    });
  }
  return findings;
}
