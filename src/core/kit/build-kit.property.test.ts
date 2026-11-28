import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { buildKit, KIT_PATHS } from './build-kit.js';
import { detectPackageManager } from './package-manager.js';
import { isSafeKitPath } from './paths.js';
import { hostileAutopsyArb, kitInputArb } from '../test-arbitraries.js';
import { emptyAutopsy, everyKindAutopsy } from './test-autopsies.js';

describe('buildKit properties', () => {
  // Property 1, validates 1.2, 1.3 and 1.6: same input, same paths and bytes; LF endings and one trailing newline.
  it('Property 1: deterministic, LF, one trailing newline', () => {
    fc.assert(
      fc.property(fc.oneof(kitInputArb, hostileAutopsyArb.map((autopsy) => ({ autopsy, options: {} }))), ({ autopsy, options }) => {
        const first = buildKit(autopsy, options);
        const second = buildKit(structuredClone(autopsy), structuredClone(options));
        expect(Object.keys(second)).toEqual(Object.keys(first));
        expect(second).toEqual(first);
        for (const text of Object.values(first)) {
          expect(text).not.toContain('\r');
          expect(text).toMatch(/[^\n]\n$/);
        }
        expect(Object.keys(first)).toEqual([...Object.keys(first)].sort());
      }),
      { numRuns: 200 },
    );
  });

  // Property 2, validates 1.4: every path is inside .kiro/, whatever the repository and package names contain.
  it('Property 2: paths stay inside .kiro/', () => {
    fc.assert(
      fc.property(hostileAutopsyArb, (autopsy) => {
        const kit = buildKit(autopsy);
        for (const path of Object.keys(kit)) expect(isSafeKitPath(path)).toBe(true);
        expect(Object.keys(kit)).toEqual([...KIT_PATHS]);
      }),
      { numRuns: 200 },
    );
  });

  // Property 9, validates 2.1, 5.1 and 5.4: the six fixed files; the policy depends on the name and package manager only.
  it('Property 9: fixed files, steering independent of findings', () => {
    fc.assert(
      fc.property(kitInputArb, kitInputArb, ({ autopsy: a, options: oa }, { autopsy: b, options: ob }) => {
        expect(Object.keys(buildKit(a, oa))).toEqual([...KIT_PATHS]);
        expect(KIT_PATHS).toHaveLength(6);
        const policy = buildKit(a, oa)['.kiro/steering/revival-policy.md'] as string;
        expect(policy.startsWith('---\ninclusion: always\n---\n')).toBe(true);
        const sameRepo = { ...b, repo: a.repo };
        const sameOptions = { ...ob, treePaths: oa.treePaths };
        expect(detectPackageManager(sameOptions.treePaths)).toBe(detectPackageManager(oa.treePaths));
        expect(buildKit(sameRepo, sameOptions)['.kiro/steering/revival-policy.md']).toBe(policy);
      }),
      { numRuns: 200 },
    );
  });
});

describe('buildKit examples', () => {
  it('contains no generation time: the clock does not change the output', () => {
    const autopsy = everyKindAutopsy();
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2001-01-01T00:00:00Z'));
      const early = buildKit(autopsy);
      vi.setSystemTime(new Date('2040-01-01T00:00:00Z'));
      expect(buildKit(autopsy)).toEqual(early);
    } finally {
      vi.useRealTimers();
    }
  });

  it('returns a frozen kit with the full file set for an autopsy without findings', () => {
    const kit = buildKit(emptyAutopsy());
    expect(Object.isFrozen(kit)).toBe(true);
    expect(Object.keys(kit)).toEqual([...KIT_PATHS]);
    const tasks = kit['.kiro/specs/revival/tasks.md'] as string;
    expect(tasks).toContain('No revival work was found');
    expect(tasks).not.toContain('- [ ]');
  });

  it('states truncation and unknown sections in design.md', () => {
    const autopsy = { ...everyKindAutopsy(), truncated: { skipped: 12 }, unknownSections: ['vulns', 'tree'] as const };
    const design = buildKit({ ...autopsy, unknownSections: [...autopsy.unknownSections] })['.kiro/specs/revival/design.md'] as string;
    expect(design).toContain('12 dependencies were not analyzed');
    expect(design).toContain('## Not examined');
    expect(design).toContain('- OSV.dev');
    expect(design).toContain('- the repository file list');
    expect(design).toContain('may be incomplete');
    expect(buildKit(everyKindAutopsy())['.kiro/specs/revival/design.md']).not.toContain('Not examined');
  });

  it('writes the declared Node.js target and the replacement decisions in design.md', () => {
    const design = buildKit(everyKindAutopsy())['.kiro/specs/revival/design.md'] as string;
    expect(design).toContain('## Node.js target');
    expect(design).toContain('targets Node.js 24');
    expect(design).toContain('| request | deprecated-dependency:request | Suggested: native `fetch`');
    expect(design).toContain('| gone-pkg | missing-dependency:gone-pkg | To be decided by Kiro');
  });

  it('writes the findings with title and evidence (label, value, source, url) in the requirements', () => {
    const requirements = buildKit(everyKindAutopsy())['.kiro/specs/revival/requirements.md'] as string;
    expect(requirements).toContain('- Evidence: Declared in .nvmrc: 0.10 (GitHub, https://github.com/octo/old-lib/blob/abc123/.nvmrc)');
    expect(requirements).toContain('## Requirement 1: The repository has a working test suite');
    expect(requirements).toContain('WHEN `npm test` is run, THE SYSTEM SHALL exit with code 0 and run at least one test.');
  });

  it('starts every task unchecked and ends it with the verification step', () => {
    const tasks = buildKit(everyKindAutopsy())['.kiro/specs/revival/tasks.md'] as string;
    expect(tasks.match(/^- \[x\]/gm)).toBeNull();
    expect(tasks.match(/^- \[ \] /gm)).toHaveLength(12);
    expect(tasks.match(/Verify: run `npm install --no-audit --no-fund` and `npm test`\. If anything fails, stop and report; do not start the next task\./g)).toHaveLength(12);
  });
});
