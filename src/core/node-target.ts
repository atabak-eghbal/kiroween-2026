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
function parseVersionText(text: string): { major: number; minor: number } | null {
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
