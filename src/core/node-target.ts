import * as semver from 'semver';
import type { Evidence } from './types.js';

export type NodeTarget = {
  source: 'engines.node' | '.nvmrc' | '.travis.yml';
  /** The text as declared, for quoting as evidence. */
  declared: string;
  major: number;
  minor: number;
  /** Key of the matching endoflife.date cycle: `0.10` for Node 0.x, otherwise the major. */
  cycle: string;
  /** True when `engines.node` allows every version (`*`, `>=0`): no real target, so no end-of-life claim. */
  unconstrained: boolean;
};

function target(source: NodeTarget['source'], declared: string, major: number, minor: number, unconstrained = false): NodeTarget {
  return { source, declared, major, minor, cycle: major === 0 ? `0.${minor}` : String(major), unconstrained };
}

// `v18`, `18.2.1`, `0.10`. Aliases such as `lts/*`, `node` or `stable` name no fixed release, so they are ignored.
export function parseVersionText(text: string): { major: number; minor: number } | null {
  const m = /^v?(\d+)(?:\.(\d+|x|\*))?/i.exec(text.trim());
  if (m === null) return null;
  const minor = m[2] !== undefined && /^\d+$/.test(m[2]) ? Number(m[2]) : 0;
  return { major: Number(m[1]), minor };
}

/**
 * Picks the Node.js release the repository declared: the minimum version `engines.node` allows, else `.nvmrc`, else
 * the lowest `.travis.yml` version. A source that cannot be read is skipped in favor of the next one.
 */
export function nodeTarget(evidence: Pick<Evidence, 'packageJson' | 'nvmrc' | 'travisNodeVersions'>): NodeTarget | null {
  const engines = evidence.packageJson.engines?.node;
  if (engines !== undefined && engines.trim() !== '') {
    try {
      const min = semver.minVersion(engines);
      if (min !== null) {
        return target('engines.node', engines, min.major, min.minor, semver.eq(min, '0.0.0'));
      }
    } catch {
      // invalid range: fall through to the next source
    }
  }
  if (evidence.nvmrc !== null) {
    const parsed = parseVersionText(evidence.nvmrc);
    if (parsed !== null) return target('.nvmrc', evidence.nvmrc.trim(), parsed.major, parsed.minor);
  }
  let lowest: NodeTarget | null = null;
  for (const declared of evidence.travisNodeVersions) {
    const parsed = parseVersionText(declared);
    if (parsed === null) continue;
    if (lowest === null || parsed.major < lowest.major || (parsed.major === lowest.major && parsed.minor < lowest.minor)) {
      lowest = target('.travis.yml', declared.trim(), parsed.major, parsed.minor);
    }
  }
  return lowest;
}

/** Node.js release lines that are not past end of life at `now`, as endoflife.date cycle keys (majors 4 and later). */
export function supportedCycles(nodeCycles: Evidence['nodeCycles'], now: Date): string[] | null {
  if ('unknown' in nodeCycles) return null;
  return nodeCycles
    .filter((c) => /^\d+$/.test(c.cycle) && Number(c.cycle) >= OLDEST_LISTED_NODE_MAJOR && (c.eol === false || Date.parse(c.eol) > now.getTime()))
    .map((c) => c.cycle);
}

/** endoflife.date starts at Node.js 4; every older release (Node 0.x, io.js 1-3) reached end of life by 2016. */
export const OLDEST_LISTED_NODE_MAJOR = 4;

export type EolState = { state: 'eol'; date: string | null } | { state: 'live' } | { state: 'unknown' };

/** End-of-life state of one release line. `date` is null for versions below 4, which endoflife.date does not list. */
export function eolOf(major: number, cycle: string, nodeCycles: Evidence['nodeCycles'], now: Date): EolState {
  if (major < OLDEST_LISTED_NODE_MAJOR) return { state: 'eol', date: null };
  if ('unknown' in nodeCycles) return { state: 'unknown' };
  const found = nodeCycles.find((c) => c.cycle === cycle);
  if (found === undefined) return { state: 'unknown' };
  if (found.eol === false || Date.parse(found.eol) > now.getTime()) return { state: 'live' };
  return { state: 'eol', date: found.eol };
}

export type NodeAssessment =
  /** The declared target excludes every supported release line. `supported` is null when the cycle data is unknown. */
  | { kind: 'runtime-eol'; target: NodeTarget; eolDate: string | null; supported: string[] | null }
  /** The range allows a supported release, but its minimum is end of life. */
  | { kind: 'obsolete-node-floor'; target: NodeTarget; eolDate: string | null; supported: string[] };

/**
 * Decides what the declared Node target means today. Only a target that excludes every supported release line is
 * end of life; a range whose minimum is old but which current Node still satisfies is an obsolete floor.
 */
export function assessNodeTarget(
  evidence: Pick<Evidence, 'packageJson' | 'nvmrc' | 'travisNodeVersions' | 'nodeCycles'>,
  now: Date,
): NodeAssessment | null {
  const target = nodeTarget(evidence);
  if (target === null || target.unconstrained) return null;
  const supported = supportedCycles(evidence.nodeCycles, now);

  if (target.source === 'engines.node') {
    const range = target.declared;
    if (supported === null || supported.length === 0) {
      // Without usable cycle data, a range that allows nothing from Node 4 on certainly excludes every supported release.
      return semver.intersects(range, `>=${OLDEST_LISTED_NODE_MAJOR}.0.0`) ? null : { kind: 'runtime-eol', target, eolDate: null, supported: null };
    }
    const eol = eolOf(target.major, target.cycle, evidence.nodeCycles, now);
    if (!supported.some((c) => semver.intersects(range, `${c}.x`))) {
      return { kind: 'runtime-eol', target, eolDate: eol.state === 'eol' ? eol.date : null, supported };
    }
    return eol.state === 'eol' ? { kind: 'obsolete-node-floor', target, eolDate: eol.date, supported } : null;
  }

  if (target.source === '.nvmrc') {
    const eol = eolOf(target.major, target.cycle, evidence.nodeCycles, now);
    return eol.state === 'eol' ? { kind: 'runtime-eol', target, eolDate: eol.date, supported } : null;
  }

  // .travis.yml: every entry must be end of life. An alias such as `node` or `lts/*` names a current release.
  for (const declared of evidence.travisNodeVersions) {
    const parsed = parseVersionText(declared);
    if (parsed === null) return null;
    const cycle = parsed.major === 0 ? `0.${parsed.minor}` : String(parsed.major);
    if (eolOf(parsed.major, cycle, evidence.nodeCycles, now).state !== 'eol') return null;
  }
  return { kind: 'runtime-eol', target: { ...target, declared: evidence.travisNodeVersions.join(', ') }, eolDate: null, supported };
}
