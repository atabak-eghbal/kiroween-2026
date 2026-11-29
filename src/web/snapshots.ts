import { diagnose } from '../core/diagnose.js';
import { EvidenceSchema } from '../core/types.js';
import type { Autopsy } from '../core/types.js';

export type Snapshot = { key: string; autopsy: Autopsy };

// Recorded snapshots are bundled and replayed through the same `diagnose` as live requests, with now = fetchedAt,
// so the landing page needs no network call (Requirement 7.2).
const files = import.meta.glob<unknown>('../../fixtures/evidence/*.json', { eager: true, import: 'default' });

export const SNAPSHOTS: Snapshot[] = Object.entries(files)
  .map(([path, json]) => {
    const evidence = EvidenceSchema.parse(json);
    return { key: path.split('/').pop()?.replace(/\.json$/, '') ?? path, autopsy: diagnose(evidence, new Date(evidence.fetchedAt)) };
  })
  .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));

/** The snapshot shown first on the landing page. */
export const FEATURED_KEY = 'shannonmoeller__handlebars-layouts';
export const featuredSnapshot = (): Snapshot | undefined => SNAPSHOTS.find((s) => s.key === FEATURED_KEY) ?? SNAPSHOTS[0];
