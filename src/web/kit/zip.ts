import { buildKit } from '../../core/kit/build-kit.js';
import type { Kit } from '../../core/kit/types.js';
import type { Autopsy, Result } from '../../core/types.js';

// The earliest time a zip entry can hold. A local-time date (not UTC) so fflate, which reads local fields, writes
// the same bytes in every timezone.
const FIXED_MTIME = new Date(1980, 0, 1, 0, 0, 0);

const compareText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Zips the kit with `fflate`, loaded only now so it stays out of the main bundle. Entries are added in sorted path
 * order with a fixed modification time, so the bytes depend only on the kit (Requirement 7.4).
 */
export async function buildKitZip(kit: Kit): Promise<Uint8Array> {
  const { strToU8, zipSync } = await import('fflate');
  const files: Record<string, Uint8Array> = {};
  for (const path of Object.keys(kit).sort(compareText)) files[path] = strToU8(kit[path] as string);
  return zipSync(files, { level: 6, mtime: FIXED_MTIME });
}

/** `<repo>-revival-kit.zip`, with the repository name reduced to `[A-Za-z0-9._-]` (Requirement 7.2). */
export function kitFileName(repoName: string): string {
  const safe = repoName.replace(/[^A-Za-z0-9._-]/g, '_');
  return `${safe === '' ? 'repository' : safe}-revival-kit.zip`;
}

export type KitDownloadError = { code: 'zip_failed' };

/** Builds the kit from the autopsy on screen and hands the zip to the browser. No server call (Requirement 7.1). */
export async function downloadKit(autopsy: Autopsy): Promise<Result<{ fileName: string }, KitDownloadError>> {
  const fileName = kitFileName(autopsy.repo.name);
  try {
    const bytes = await buildKitZip(buildKit(autopsy));
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/zip' }));
    try {
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      link.rel = 'noopener';
      document.body.append(link);
      link.click();
      link.remove();
    } finally {
      URL.revokeObjectURL(url);
    }
    return { ok: true, value: { fileName } };
  } catch {
    return { ok: false, error: { code: 'zip_failed' } };
  }
}
