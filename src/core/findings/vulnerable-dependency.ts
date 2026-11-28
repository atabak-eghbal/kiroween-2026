import type { Advisory, DetectContext, Evidence, Finding, Severity } from '../types.js';
import { OSV, item, registryName, versionItem } from './shared.js';

function severityOf(advisories: Advisory[]): Severity {
  if (advisories.some((a) => a.severity === 'critical')) return 'critical';
  if (advisories.every((a) => a.severity === 'low')) return 'minor';
  return 'major';
}

export function detect(evidence: Evidence, ctx: DetectContext): Finding[] {
  if ('unknown' in evidence.vulns) return [];
  const vulns = evidence.vulns;
  const findings: Finding[] = [];
  for (const dep of ctx.dependencies) {
    if (dep.status !== 'resolved' || dep.version === undefined) continue;
    const advisories = vulns[`${registryName(dep) ?? dep.name}@${dep.version}`];
    if (advisories === undefined || advisories.length === 0) continue;

    const sorted = [...advisories].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    findings.push({
      id: `vulnerable-dependency:${dep.name}`,
      kind: 'vulnerable-dependency',
      severity: severityOf(sorted),
      title: `${dep.name}@${dep.version} has ${sorted.length} known ${sorted.length === 1 ? 'vulnerability' : 'vulnerabilities'}.`,
      package: dep.name,
      evidence: [
        ...sorted.map((a) =>
          item(`${a.id} (${a.severity})`, a.summary === undefined || a.summary === '' ? a.id : `${a.id}: ${a.summary}`, OSV, a.url),
        ),
        versionItem(evidence, dep, registryName(dep) ?? dep.name),
      ],
      deduction: 0,
    });
  }
  return findings;
}
