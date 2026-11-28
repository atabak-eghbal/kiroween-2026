import { registryTarget } from '../era.js';
import { lockfileNameOf } from '../locked.js';
import type { Evidence, EvidenceItem, PackageFacts, ResolvedDep } from '../types.js';

export const GITHUB = 'GitHub';
export const NPM = 'npm registry';
export const OSV = 'OSV.dev';
export const ENDOFLIFE = 'endoflife.date';

/** Name of the registry package a declared dependency refers to, or null for non-registry specifiers. */
export function registryName(dep: Pick<ResolvedDep, 'name' | 'range'>): string | null {
  const target = registryTarget(dep.name, dep.range);
  return target.kind === 'registry' ? target.name : null;
}

/** The registry entry for a dependency, only when it was fetched and exists. */
export function factsFor(evidence: Evidence, dep: ResolvedDep): PackageFacts | null {
  const name = registryName(dep);
  const entry = name === null ? undefined : evidence.packages[name];
  return entry !== undefined && 'versions' in entry ? entry : null;
}

export function npmUrl(name: string, version?: string): string {
  const base = `https://www.npmjs.com/package/${name}`;
  return version === undefined ? base : `${base}/v/${version}`;
}

/** Link to a file at the last commit, so the evidence stays valid after the branch moves. */
export function fileUrl(evidence: Evidence, path: string): string {
  return `${evidence.repo.htmlUrl}/blob/${evidence.lastCommit.sha}/${path}`;
}

export function treeUrl(evidence: Evidence): string {
  return `${evidence.repo.htmlUrl}/tree/${evidence.lastCommit.sha}`;
}

export function item(label: string, value: string, source: string, url: string): EvidenceItem {
  return { label, value, source, url };
}

/** Which version a finding looked at and where it came from (Requirement 3.8). */
export function versionItem(evidence: Evidence, dep: ResolvedDep, pkg: string): EvidenceItem {
  const file = lockfileNameOf(evidence);
  if (dep.versionSource === 'locked' && file !== null) {
    return item('Version analyzed', `${dep.version} (locked in ${file})`, GITHUB, fileUrl(evidence, file));
  }
  return item('Version analyzed', `${dep.version} (estimated from the range ${dep.range === '' ? '(empty)' : dep.range} at the time of death)`, NPM, npmUrl(pkg, dep.version));
}
