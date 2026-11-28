import { registryTarget } from '../era.js';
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
