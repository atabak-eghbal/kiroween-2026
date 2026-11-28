import type { Evidence } from './types.js';

/** Locked versions of direct dependencies, or an empty map when the evidence has no usable lockfile. */
export function lockedVersionsOf(evidence: Pick<Evidence, 'lockfile'>): Readonly<Record<string, string>> {
  const lock = evidence.lockfile;
  return lock !== undefined && 'versions' in lock ? lock.versions : {};
}

/** The lockfile name when versions were read from one. */
export function lockfileNameOf(evidence: Pick<Evidence, 'lockfile'>): string | null {
  const lock = evidence.lockfile;
  return lock !== undefined && 'versions' in lock ? lock.file : null;
}
