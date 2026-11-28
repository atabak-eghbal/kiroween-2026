import { z } from 'zod';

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

export const ResolvedDepSchema: z.ZodType<ResolvedDep> = z.object({
  name: z.string(),
  range: z.string(),
  kind: z.enum(['prod', 'dev']),
  status: z.enum(['resolved', 'unresolved', 'missing', 'unknown']),
  version: z.string().optional(),
  publishedAfterDeath: z.boolean().optional(),
  reason: z.string().optional(),
});

const IsoDate = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'Expected an ISO 8601 date');
const HttpsUrl = z.string().regex(/^https:\/\//, 'Expected an https:// URL');
const Unknown = z.object({ unknown: z.literal(true) });

export const AdvisorySchema = z.object({
  id: z.string().min(1),
  // Only present when OSV.dev details were fetched for the advisory (Requirement 4.5).
  summary: z.string().optional(),
  severity: z.enum(['critical', 'high', 'moderate', 'low', 'unknown']),
  url: HttpsUrl,
});
export type Advisory = z.infer<typeof AdvisorySchema>;

export const NodeCycleSchema = z.object({
  cycle: z.string(),
  eol: z.union([z.string(), z.literal(false)]),
  released: z.string(),
});
export type NodeCycle = z.infer<typeof NodeCycleSchema>;

export const RepoFactsSchema = z.object({
  owner: z.string(),
  name: z.string(),
  defaultBranch: z.string(),
  archived: z.boolean(),
  stars: z.number().int().nonnegative(),
  forks: z.number().int().nonnegative(),
  openIssues: z.number().int().nonnegative(),
  license: z.string().nullable(),
  htmlUrl: HttpsUrl,
});
export type RepoFacts = z.infer<typeof RepoFactsSchema>;

export const PackageJsonSchema = z.object({
  name: z.string().optional(),
  engines: z.object({ node: z.string().optional() }).optional(),
  scripts: z.record(z.string(), z.string()).optional(),
  dependencies: z.record(z.string(), z.string()),
  devDependencies: z.record(z.string(), z.string()),
});
export type PackageJson = z.infer<typeof PackageJsonSchema>;

export const EvidenceSchema = z.object({
  schemaVersion: z.literal(1),
  fetchedAt: IsoDate,
  repo: RepoFactsSchema,
  lastCommit: z.object({ sha: z.string(), date: IsoDate, url: HttpsUrl }),
  tree: z.object({ paths: z.array(z.string()), truncated: z.boolean() }),
  packageJson: PackageJsonSchema,
  nvmrc: z.string().nullable(),
  travisNodeVersions: z.array(z.string()),
  // Keyed by registry package name (the aliased package for `npm:` specifiers).
  packages: z.record(z.string(), z.union([PackageFactsSchema, z.object({ missing: z.literal(true) }), Unknown])),
  // Keyed by `name@version` of the registry package.
  vulns: z.union([z.record(z.string(), z.array(AdvisorySchema)), Unknown]),
  nodeCycles: z.union([z.array(NodeCycleSchema), Unknown]),
});
export type Evidence = z.infer<typeof EvidenceSchema>;

export const FINDING_KINDS = [
  'runtime-eol',
  'deprecated-dependency',
  'missing-dependency',
  'majors-behind',
  'vulnerable-dependency',
  'dead-ci',
  'no-lockfile',
  'no-tests',
] as const;
export type FindingKind = (typeof FINDING_KINDS)[number];

export const EvidenceItemSchema = z.object({
  label: z.string().min(1),
  value: z.string(),
  source: z.string().min(1),
  url: HttpsUrl,
});
export type EvidenceItem = z.infer<typeof EvidenceItemSchema>;

export const FindingSchema = z.object({
  id: z.string(), // `${kind}:${package ?? 'repo'}`
  kind: z.enum(FINDING_KINDS),
  severity: z.enum(['critical', 'major', 'minor']),
  title: z.string(),
  package: z.string().optional(),
  evidence: z.array(EvidenceItemSchema).min(1),
  deduction: z.number().int().nonnegative(), // filled in by score.ts
});
export type Finding = z.infer<typeof FindingSchema>;

export const VERDICTS = ['Sleeping', 'Dead', 'Long dead', 'Fossilized'] as const;
export type Verdict = (typeof VERDICTS)[number];

export const PACKAGE_MANAGERS = ['npm', 'yarn', 'pnpm'] as const;
export type PackageManager = (typeof PACKAGE_MANAGERS)[number];

export const UNKNOWN_SECTIONS = ['packages', 'vulns', 'nodeCycles', 'tree'] as const;
export type UnknownSection = (typeof UNKNOWN_SECTIONS)[number];

export const AutopsySchema = z.object({
  engineVersion: z.string(),
  repo: RepoFactsSchema,
  timeOfDeath: IsoDate,
  ageDays: z.number().int().nonnegative(),
  dependencies: z.array(ResolvedDepSchema),
  truncated: z.object({ skipped: z.number().int().positive() }).nullable(),
  findings: z.array(FindingSchema),
  agePenalty: z.number().int().nonnegative(),
  score: z.number().int().min(0).max(100),
  verdict: z.enum(VERDICTS),
  unknownSections: z.array(z.enum(UNKNOWN_SECTIONS)),
  // Detected from the root lockfile. The default keeps autopsies cached before this field existed readable.
  packageManager: z.enum(PACKAGE_MANAGERS).default('npm'),
  fetchedAt: IsoDate,
});
export type Autopsy = z.infer<typeof AutopsySchema>;

/** Inputs shared by every detector, computed once by `diagnose`. */
export type DetectContext = {
  now: Date;
  timeOfDeath: string;
  /** The analyzed dependencies (at most 150), already era-resolved. */
  dependencies: ResolvedDep[];
};
