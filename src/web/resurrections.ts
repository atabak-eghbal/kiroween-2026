import { z } from 'zod';
import { VERDICTS } from '../core/types.js';

const githubUrl = z.url().refine((u) => u.startsWith('https://github.com/'), 'must be an https://github.com/ URL');
const exit = z.object({ exitCode: z.number().int() });

export const ResurrectionSchema = z.object({
  schemaVersion: z.literal(1),
  repo: z.string().regex(/^[^/\s]+\/[^/\s]+$/),
  upstreamUrl: githubUrl,
  lastUpstreamCommit: z.object({ sha: z.string().min(1), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }),
  autopsy: z.object({
    snapshot: z.string().min(1),
    score: z.number().int().min(0).max(100),
    verdict: z.enum(VERDICTS),
    findings: z.number().int().nonnegative(),
  }),
  before: z.object({ node: z.string(), install: exit, test: exit.extend({ error: z.string().min(1) }) }),
  revival: z.object({
    agent: z.string(),
    tasks: z.number().int().nonnegative(),
    commits: z.number().int().nonnegative(),
    firstAttempt: z.string().min(1),
    testsBefore: z.number().int().nonnegative(),
    testsAfter: z.number().int().nonnegative(),
  }),
  after: z.object({
    node: z.string(),
    install: exit,
    test: exit.extend({ passing: z.number().int().nonnegative() }),
    fork: githubUrl,
    ciRun: z.object({ url: githubUrl, conclusion: z.string() }),
  }),
  recordedAt: z.string(),
});
export type Resurrection = z.infer<typeof ResurrectionSchema> & { key: string };

export const parseResurrection = (json: unknown) => ResurrectionSchema.parse(json);

/** Validates and orders recorded files; a malformed file throws with its name so the build and tests fail. */
export function loadResurrections(files: Record<string, unknown>): Resurrection[] {
  return Object.entries(files)
    .map(([path, json]): Resurrection => {
      const key = path.split('/').pop()?.replace(/\.json$/, '') ?? path;
      const parsed = ResurrectionSchema.safeParse(json);
      if (!parsed.success) throw new Error(`Invalid resurrection file ${key}.json: ${parsed.error.message}`);
      return { ...parsed.data, key };
    })
    .sort((a, b) => (a.repo < b.repo ? -1 : a.repo > b.repo ? 1 : 0));
}

const files = import.meta.glob<unknown>('../../fixtures/resurrections/*.json', { eager: true, import: 'default' });
export const RESURRECTIONS: Resurrection[] = loadResurrections(files);
