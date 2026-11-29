import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { buildKit } from '../src/core/kit/build-kit.js';
import { isSafeKitPath } from '../src/core/kit/paths.js';
import { parseProjectInput } from '../src/core/project-input.js';
import { hostileAutopsyArb } from '../src/core/test-arbitraries.js';
import { AutopsySchema } from '../src/core/types.js';
import { DEFAULT_API_BASE, KitOutput, seanceAutopsy, seanceRevivalKit } from './tools.js';
import { summarize } from './summary.js';

describe('MCP tool properties', () => {
  // Property 1, validates 2.3: whatever the repository and package names contain, kit paths stay inside .kiro/.
  it('Property 1: seance_revival_kit returns only paths inside .kiro/', async () => {
    let checked = 0;
    await fc.assert(
      fc.asyncProperty(hostileAutopsyArb, async (autopsy) => {
        const result = await seanceRevivalKit({ repo: 'a/b' }, { fetch: async () => Response.json(autopsy), baseUrl: DEFAULT_API_BASE });
        // The API body round-trips through JSON and the schema; hostile names may legitimately be refused as unreadable.
        if (result.isError) return;
        checked += 1;
        const output = KitOutput.parse(JSON.parse(result.content[0]?.text ?? ''));
        for (const file of output.files) {
          expect(file.path.startsWith('.kiro/')).toBe(true);
          expect(isSafeKitPath(file.path)).toBe(true);
        }
      }),
      { numRuns: 200 },
    );
    expect(checked).toBeGreaterThan(100);
  });

  // Property 2, validates 1.2 and 1.3: input the classifier rejects never reaches the network.
  it('Property 2: rejected input makes no fetch call', async () => {
    await fc.assert(
      fc.asyncProperty(fc.string(), async (repo) => {
        fc.pre(repo.length > 0 && !parseProjectInput(repo).ok);
        const fetchMock = vi.fn<typeof fetch>();
        const result = await seanceAutopsy({ repo }, { fetch: fetchMock, baseUrl: DEFAULT_API_BASE });
        expect(result.isError).toBe(true);
        expect(fetchMock).not.toHaveBeenCalled();
      }),
      { numRuns: 200 },
    );
  });

  // Property 3, validates 2.1: the files are exactly what the pure buildKit gives for the autopsy the API returned.
  it('Property 3: files equal buildKit of the returned autopsy', async () => {
    await fc.assert(
      fc.asyncProperty(hostileAutopsyArb, async (autopsy) => {
        const body = JSON.parse(JSON.stringify(autopsy)) as typeof autopsy;
        const result = await seanceRevivalKit({ repo: 'a/b' }, { fetch: async () => Response.json(body), baseUrl: DEFAULT_API_BASE });
        if (result.isError) return;
        const output = KitOutput.parse(JSON.parse(result.content[0]?.text ?? ''));
        const parsedBack = AutopsySchema.parse(body);
        expect(Object.fromEntries(output.files.map((f) => [f.path, f.content]))).toEqual({ ...buildKit(parsedBack) });
      }),
      { numRuns: 200 },
    );
  });

  // Property 4, validates 1.6: the summary names verdict and score and lists at most three findings.
  it('Property 4: summary has verdict, score and at most three findings', () => {
    fc.assert(
      fc.property(hostileAutopsyArb, (autopsy) => {
        const text = summarize(autopsy);
        expect(text).toContain(autopsy.verdict);
        expect(text).toContain(`${autopsy.score}/100`);
        expect(text.match(/^\d\. \[/gm)?.length ?? 0).toBe(Math.min(3, autopsy.findings.length));
      }),
      { numRuns: 200 },
    );
  });

  it('is a stable example: the shape of a rejected input', () => {
    expect(parseProjectInput('').ok).toBe(false);
  });
});
