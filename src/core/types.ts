import { z } from 'zod';

// Placeholder for the rest of the data model: Evidence, Finding, Autopsy (spec task 2.1).
export type Severity = 'critical' | 'major' | 'minor';

/** Success/failure value returned across module boundaries instead of throwing. */
export type Result<T, E = string> = { ok: true; value: T } | { ok: false; error: E };

// normalized lower-case key + display names
export type RepoRef = { owner: string; repo: string };

export type PackageFacts = {
  versions: Record<string, { published: string; deprecated?: string }>;
  latest: string;
};

export type ResolvedDep = {
  name: string;
  range: string;
  kind: 'prod' | 'dev';
  status: 'resolved' | 'unresolved' | 'missing' | 'unknown';
  version?: string;
  publishedAfterDeath?: boolean;
  reason?: string;
};

export const RepoRefSchema: z.ZodType<RepoRef> = z.object({
  owner: z.string(),
  repo: z.string(),
});

export const PackageFactsSchema: z.ZodType<PackageFacts> = z.object({
  versions: z.record(
    z.string(),
    z.object({ published: z.string(), deprecated: z.string().optional() }),
  ),
  latest: z.string(),
});
