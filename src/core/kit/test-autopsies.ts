import { diagnose } from '../diagnose.js';
import { baseEvidence, facts, NOW } from '../test-evidence.js';
import type { Autopsy } from '../types.js';

/** An autopsy with every finding kind; `tslint` is both deprecated and a major behind. */
export function everyKindAutopsy(): Autopsy {
  return diagnose(
    baseEvidence({
      tree: { paths: ['package.json', '.travis.yml'], truncated: false },
      nvmrc: '0.10',
      packageJson: {
        name: 'old-lib',
        dependencies: { request: '^2.88.0', 'gone-pkg': '^1.0.0', 'old-dep': '^1.0.0', 'bad-dep': '^1.0.0' },
        devDependencies: { tslint: '^5.0.0', 'dev-old': '^1.0.0', zeta: '^1.0.0' },
      },
      packages: {
        request: facts({ '2.88.0': { published: '2018-01-01T00:00:00Z', deprecated: 'request has been deprecated' } }, '2.88.0'),
        'gone-pkg': { missing: true },
        'old-dep': facts({ '1.0.0': '2018-01-01T00:00:00Z', '3.0.0': '2024-01-01T00:00:00Z' }, '3.0.0'),
        'bad-dep': facts({ '1.0.0': '2018-01-01T00:00:00Z' }, '1.0.0'),
        tslint: facts(
          {
            '5.0.0': { published: '2018-01-01T00:00:00Z', deprecated: 'TSLint has been deprecated\nin favor of ESLint' },
            '6.0.0': { published: '2024-01-01T00:00:00Z', deprecated: 'TSLint has been deprecated' },
          },
          '6.0.0',
        ),
        'dev-old': facts({ '1.0.0': '2018-01-01T00:00:00Z', '2.0.0': '2024-01-01T00:00:00Z' }, '2.0.0'),
        zeta: facts({ '1.0.0': '2018-01-01T00:00:00Z', '2.0.0': '2024-01-01T00:00:00Z' }, '2.0.0'),
      },
      vulns: {
        'bad-dep@1.0.0': [{ id: 'GHSA-aaaa', severity: 'critical', summary: 'Remote code execution', url: 'https://osv.dev/vulnerability/GHSA-aaaa' }],
      },
      nodeCycles: [{ cycle: '0.10', eol: '2016-10-31', released: '2013-03-11' }],
    }),
    NOW,
  );
}

export function emptyAutopsy(): Autopsy {
  return diagnose(baseEvidence(), NOW);
}
