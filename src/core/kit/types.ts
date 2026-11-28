import type { EvidenceItem, UnknownSection } from '../types.js';

/** Kit path -> UTF-8 text. Keys are inserted in sorted order. */
export type Kit = Readonly<Record<string, string>>;

export type PackageManager = 'npm' | 'pnpm' | 'yarn';

export type Replacement = { to: string; hint: string };

export type KitOptions = {
  /** Node.js LTS major for the bump and CI. Defaults to `TARGET_NODE_LTS`. */
  targetNode?: number;
  /** Defaults to the curated table. */
  replacements?: Readonly<Record<string, Replacement>>;
  /** Repository file paths (`evidence.tree.paths`). The autopsy does not carry them; absent means npm. */
  treePaths?: readonly string[];
};

export type ResolvedKitOptions = {
  targetNode: number;
  replacements: Readonly<Record<string, Replacement>>;
  packageManager: PackageManager;
};

export type TaskGroup = 'safety-net' | 'runtime' | 'replace' | 'vulnerable' | 'major' | 'ci' | 'lockfile';

export type RevivalTask = {
  n: number;
  group: TaskGroup;
  title: string;
  body: string[];
  findingIds: string[];
  evidence: EvidenceItem[];
  /** Number in the generated requirements.md. */
  requirement: number;
};

export type Availability = { status: 'ready' } | { status: 'needs-confirmation'; unknown: UnknownSection[] };
