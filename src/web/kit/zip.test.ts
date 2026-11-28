import { afterEach, describe, expect, it, vi } from 'vitest';
import { everyKindAutopsy } from '../../core/kit/test-autopsies.js';
import { downloadKit, kitFileName } from './zip.js';

afterEach(() => vi.unstubAllGlobals());

describe('kitFileName', () => {
  it('sanitizes the repository name to [A-Za-z0-9._-]', () => {
    expect(kitFileName('q')).toBe('q-revival-kit.zip');
    expect(kitFileName('my.lib_v2-x')).toBe('my.lib_v2-x-revival-kit.zip');
    expect(kitFileName('a/b c\\d é👻')).toMatch(/^[A-Za-z0-9._-]+-revival-kit\.zip$/);
    expect(kitFileName('')).toBe('repository-revival-kit.zip');
  });
});

describe('downloadKit', () => {
  function stubBrowser() {
    const clicks: { href: string; download: string }[] = [];
    const blobs: Blob[] = [];
    const revoked: string[] = [];
    const link = { href: '', download: '', rel: '', click() { clicks.push({ href: this.href, download: this.download }); }, remove() {} };
    vi.stubGlobal('document', { createElement: () => link, body: { append() {} } });
    vi.stubGlobal('URL', { createObjectURL: (b: Blob) => (blobs.push(b), 'blob:kit'), revokeObjectURL: (u: string) => revoked.push(u) });
    return { clicks, blobs, revoked };
  }

  it('builds the kit, hands a zip blob to the browser under the sanitized name and revokes the URL', async () => {
    const { clicks, blobs, revoked } = stubBrowser();
    const result = await downloadKit(everyKindAutopsy());
    expect(result).toEqual({ ok: true, value: { fileName: 'old-lib-revival-kit.zip' } });
    expect(clicks).toEqual([{ href: 'blob:kit', download: 'old-lib-revival-kit.zip' }]);
    expect(blobs[0]?.type).toBe('application/zip');
    expect(blobs[0]?.size).toBeGreaterThan(0);
    expect(revoked).toEqual(['blob:kit']);
  });

  it('returns a typed error instead of throwing when the browser cannot build the download', async () => {
    stubBrowser();
    vi.stubGlobal('URL', { createObjectURL: () => { throw new Error('quota'); }, revokeObjectURL: () => undefined });
    expect(await downloadKit(everyKindAutopsy())).toEqual({ ok: false, error: { code: 'zip_failed' } });
  });
});
