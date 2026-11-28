import { EvidenceSchema } from '../core/types.js';
import type { Evidence } from '../core/types.js';
import type { HttpFixture } from './http-fixture.js';

// Raw text imports keep tsc from inferring a type for megabytes of recorded JSON.
const http = import.meta.glob('../../fixtures/http/*.json', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const evidence = import.meta.glob('../../fixtures/evidence/*.json', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

function pick(files: Record<string, string>, name: string): string {
  const entry = Object.entries(files).find(([path]) => path.endsWith(`/${name}.json`));
  if (entry === undefined) throw new Error(`Missing fixture ${name}`);
  return entry[1];
}

export const httpFixture = (name: string): HttpFixture => JSON.parse(pick(http, name)) as HttpFixture;
export const evidenceFixture = (name: string): Evidence => EvidenceSchema.parse(JSON.parse(pick(evidence, name)));
