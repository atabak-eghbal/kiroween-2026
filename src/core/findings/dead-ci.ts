import type { Evidence, Finding } from '../types.js';
import { GITHUB, fileUrl, item } from './shared.js';

export function detect(evidence: Evidence): Finding[] {
  // A truncated tree may simply be missing the workflow files, so absence proves nothing (Requirement 4.12).
  if (evidence.tree.truncated) return [];
  const paths = evidence.tree.paths;
  if (!paths.includes('.travis.yml') || paths.some((p) => p.startsWith('.github/workflows/'))) return [];
  return [
    {
      id: 'dead-ci:repo',
      kind: 'dead-ci',
      severity: 'minor',
      title: 'CI runs on Travis CI only, and travis-ci.org shut down in 2021.',
      evidence: [item('CI configuration', '.travis.yml present, no .github/workflows/ files', GITHUB, fileUrl(evidence, '.travis.yml'))],
      deduction: 0,
    },
  ];
}
