import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { diagnose } from '../src/core/diagnose.js';
import { buildKit } from '../src/core/kit/build-kit.js';
import type { Kit } from '../src/core/kit/types.js';
import { EvidenceSchema } from '../src/core/types.js';
import type { Autopsy, Evidence } from '../src/core/types.js';

export const FIXTURES = join(import.meta.dirname, '..', 'fixtures');
export const EVIDENCE_DIR = join(FIXTURES, 'evidence');
export const EXPECTED_DIR = join(FIXTURES, 'expected');
export const HTTP_DIR = join(FIXTURES, 'http');
export const KITS_DIR = join(FIXTURES, 'kits');

export const fixtureName = (owner: string, repo: string): string => `${owner}__${repo}`.toLowerCase();

export function readEvidence(path: string): Evidence {
  return EvidenceSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
}

/** A snapshot is always replayed with `now` = its fetch time, the same as the browser does. */
export function expectedAutopsy(evidence: Evidence): Autopsy {
  return diagnose(evidence, new Date(evidence.fetchedAt));
}

export const toJson = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

/** The revival kit of a snapshot, built with the snapshot's file list so the package manager is detected as in production. */
export function expectedKit(evidence: Evidence): Kit {
  return buildKit(expectedAutopsy(evidence), { treePaths: evidence.tree.paths });
}

/** Expected kits are stored as real folders (`fixtures/kits/<name>/.kiro/...`) so they can be read and diffed as files. */
export function writeKitDir(name: string, kit: Kit): void {
  const root = join(KITS_DIR, name);
  rmSync(root, { recursive: true, force: true });
  for (const [path, text] of Object.entries(kit)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
}

export function readKitDir(name: string): Kit | null {
  const root = join(KITS_DIR, name);
  const out: Record<string, string> = {};
  const walk = (dir: string, prefix: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const rel = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
      if (entry.isDirectory()) walk(join(dir, entry.name), rel);
      else out[rel] = readFileSync(join(dir, entry.name), 'utf8');
    }
  };
  try {
    walk(root, '');
  } catch {
    return null;
  }
  return out;
}
