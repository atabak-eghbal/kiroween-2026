import { coerce } from 'semver';
import type { FindingKind, Severity, UnknownSection } from '../../core/types.js';

/** `2021-09-15` from any ISO 8601 timestamp (UTC), unambiguous for every reader. */
export const formatDate = (iso: string): string => new Date(iso).toISOString().slice(0, 10);

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

/** "5 years, 2 months" from a day count (365-day years, 30-day months); "12 days" below a month. */
export function formatAge(days: number): string {
  const years = Math.floor(days / 365);
  const months = Math.floor((days % 365) / 30);
  if (years > 0) return months > 0 ? `${plural(years, 'year')}, ${plural(months, 'month')}` : plural(years, 'year');
  if (months > 0) return plural(months, 'month');
  return plural(days, 'day');
}

export const KIND_LABEL: Record<FindingKind, string> = {
  'runtime-eol': 'Runtime past end of life',
  'obsolete-node-floor': 'Obsolete Node floor',
  'deprecated-dependency': 'Deprecated dependency',
  'missing-dependency': 'Missing dependency',
  'majors-behind': 'Major versions behind',
  'vulnerable-dependency': 'Known vulnerability',
  'dead-ci': 'Dead CI',
  'no-lockfile': 'No lockfile',
  'no-tests': 'No tests',
};

export const SEVERITY_LABEL: Record<Severity, string> = { critical: 'Critical', major: 'Major', minor: 'Minor' };

export const UNKNOWN_LABEL: Record<UnknownSection, string> = {
  packages: 'npm registry data for some dependencies',
  vulns: 'vulnerability data from OSV.dev',
  nodeCycles: 'Node.js end-of-life dates from endoflife.date',
  tree: 'the complete file tree from GitHub',
};

export const pluralize = plural;

/** "v24.22.3" -> "24"; falls back to the recorded string when it is not a version. */
export const nodeMajor = (version: string): string => String(coerce(version)?.major ?? version);
