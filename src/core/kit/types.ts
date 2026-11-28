import type { EvidenceItem, PackageManager, UnknownSection } from '../types.js';

/** Kit path -> UTF-8 text. Keys are inserted in sorted order. */
export type Kit = Readonly<Record<string, string>>;

export type Replacement = { to: string; hint: string };

export type KitOptions = {
  /** Node.js LTS major for the bump and CI. Defaults to `TARGET_NODE_LTS`. */
  targetNode?: number;
  /** Defaults to the curated table. */
  replacements?: Readonly<Record<string, Replacement>>;
};

export type ResolvedKitOptions = {
  targetNode: number;
  replacements: Readonly<Record<string, Replacement>>;
  /** From `autopsy.packageManager`. */
  packageManager: PackageManager;
};

export type TaskGroup = 'baseline' | 'runtime' | 'floor' | 'replace' | 'vulnerable' | 'major' | 'ci' | 'lockfile';

export type RevivalTask = {
  n: number;
  group: TaskGroup;
  title: string;
  body: string[];
  /** Empty for the baseline task, except `no-tests:repo` when that finding exists (the baseline adds the smoke test). */
  findingIds: string[];
  evidence: EvidenceItem[];
  /** Number in the generated requirements.md. */
  requirement: number;
};

export type Availability = { status: 'ready' } | { status: 'needs-confirmation'; unknown: UnknownSection[] };
