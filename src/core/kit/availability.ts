import type { Autopsy, UnknownSection } from '../types.js';
import type { Availability } from './types.js';

const PLAIN_NAMES: Record<UnknownSection, string> = {
  packages: 'the npm registry',
  vulns: 'OSV.dev',
  nodeCycles: 'endoflife.date',
  tree: 'the repository file list',
};

export function kitAvailability(autopsy: Autopsy): Availability {
  return autopsy.unknownSections.length === 0
    ? { status: 'ready' }
    : { status: 'needs-confirmation', unknown: [...autopsy.unknownSections] };
}

/** Plain-language source names, one per section, in the given order. */
export function describeUnknown(sections: readonly UnknownSection[]): string[] {
  return sections.map((s) => PLAIN_NAMES[s]);
}
