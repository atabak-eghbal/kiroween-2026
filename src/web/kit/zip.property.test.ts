import { unzipSync, strFromU8 } from 'fflate';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { isSafeKitPath } from '../../core/kit/paths.js';
import { buildKit } from '../../core/kit/build-kit.js';
import { hostileAutopsyArb, kitInputArb } from '../../core/test-arbitraries.js';
import { buildKitZip } from './zip.js';

const kitArb = fc.dictionary(
  fc.array(fc.stringMatching(/^[a-z0-9._-]{1,12}$/), { minLength: 1, maxLength: 3 }).map((segments) => `.kiro/${segments.join('/')}`),
  fc.string({ maxLength: 200 }),
  { maxKeys: 8 },
);

describe('zip properties', () => {
  // Property 13, validates 7.1 and 7.3: unzipping gives the same paths and the same text.
  it('Property 13: zip round trip', async () => {
    await fc.assert(
      fc.asyncProperty(kitArb, async (kit) => {
        const entries = unzipSync(await buildKitZip(kit));
        expect(Object.keys(entries).sort()).toEqual(Object.keys(kit).sort());
        for (const [path, text] of Object.entries(kit)) expect(strFromU8(entries[path] as Uint8Array)).toBe(text);
      }),
      { numRuns: 50 },
    );
  });

  // Property 1 (zip part), validates 7.4: same kit, same bytes, whatever the insertion order.
  it('Property 1: the zip bytes depend only on the kit', async () => {
    await fc.assert(
      fc.asyncProperty(kitInputArb, async ({ autopsy, options }) => {
        const kit = buildKit(autopsy, options);
        const reversed = Object.fromEntries(Object.entries(kit).reverse());
        expect(await buildKitZip(reversed)).toEqual(await buildKitZip(kit));
      }),
      { numRuns: 50 },
    );
  });

  // Property 2 (zip part), validates 7.3: every zip entry name is a kit path, so unzipping at the root creates `.kiro/` only.
  it('Property 2: every zip entry name equals a kit path inside .kiro/', async () => {
    await fc.assert(
      fc.asyncProperty(hostileAutopsyArb, async (autopsy) => {
        const kit = buildKit(autopsy);
        const names = Object.keys(unzipSync(await buildKitZip(kit)));
        expect(names.sort()).toEqual(Object.keys(kit).sort());
        for (const name of names) expect(isSafeKitPath(name)).toBe(true);
      }),
      { numRuns: 50 },
    );
  });

  it('writes the same bytes in any timezone-independent way: a fixed 1980-01-01 time on every entry', async () => {
    const kit = { '.kiro/a.md': 'a\n', '.kiro/b.md': 'b\n' };
    const bytes = await buildKitZip(kit);
    expect(await buildKitZip(kit)).toEqual(bytes);
    // Local-file header: DOS time and date at offsets 10 to 13; 1980-01-01 00:00 is time 0, date 0x0021.
    const view = new DataView(bytes.buffer, bytes.byteOffset);
    expect([view.getUint16(10, true), view.getUint16(12, true)]).toEqual([0, 0x21]);
  });
});
