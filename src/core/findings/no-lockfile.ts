import type { Evidence, Finding } from '../types.js';
import { GITHUB, item, treeUrl } from './shared.js';

// Only root files count: a lockfile in a subfolder (test fixtures, examples) does not pin this package's install.
const LOCKFILES = ['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'npm-shrinkwrap.json'];

export function detect(evidence: Evidence): Finding[] {
  if (evidence.tree.truncated) return [];
  if (LOCKFILES.some((f) => evidence.tree.paths.includes(f))) return [];
  return [
    {
      id: 'no-lockfile:repo',
      kind: 'no-lockfile',
      severity: 'minor',
      title: 'No lockfile is committed, so installs resolve to whatever is newest today.',
      evidence: [item('Lockfiles checked', LOCKFILES.join(', '), GITHUB, treeUrl(evidence))],
      deduction: 0,
    },
  ];
}
