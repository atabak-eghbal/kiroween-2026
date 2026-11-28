import type { Evidence, Finding } from '../types.js';
import { GITHUB, fileUrl, item } from './shared.js';

// The placeholder `npm init` writes: `echo "Error: no test specified" && exit 1`.
const PLACEHOLDER = /no test specified/i;

export function detect(evidence: Evidence): Finding[] {
  const script = evidence.packageJson.scripts?.['test'];
  const hasTests = script !== undefined && script.trim() !== '' && !PLACEHOLDER.test(script);
  if (hasTests) return [];
  return [
    {
      id: 'no-tests:repo',
      kind: 'no-tests',
      severity: 'minor',
      title: script === undefined ? 'package.json has no test script.' : 'The test script is the npm placeholder or empty.',
      evidence: [item('scripts.test', script === undefined ? '(not defined)' : script, GITHUB, fileUrl(evidence, 'package.json'))],
      deduction: 0,
    },
  ];
}
