import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { diagnose } from '../src/core/diagnose.js';
import { EvidenceSchema } from '../src/core/types.js';
import type { Autopsy, Evidence } from '../src/core/types.js';

export const FIXTURES = join(import.meta.dirname, '..', 'fixtures');
export const EVIDENCE_DIR = join(FIXTURES, 'evidence');
export const EXPECTED_DIR = join(FIXTURES, 'expected');
export const HTTP_DIR = join(FIXTURES, 'http');

export const fixtureName = (owner: string, repo: string): string => `${owner}__${repo}`.toLowerCase();

export function readEvidence(path: string): Evidence {
  return EvidenceSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
}

/** A snapshot is always replayed with `now` = its fetch time, the same as the browser does. */
export function expectedAutopsy(evidence: Evidence): Autopsy {
  return diagnose(evidence, new Date(evidence.fetchedAt));
}

export const toJson = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;
