import { describe, expect, it } from 'vitest';
import { mapPool } from './pool.js';

describe('mapPool', () => {
  it('never runs more than the limit at once and keeps the order', async () => {
    let active = 0;
    let peak = 0;
    const items = Array.from({ length: 30 }, (_, i) => i);
    const out = await mapPool(items, 8, async (n) => {
      active++;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 2));
      active--;
      return n * 2;
    });
    expect(peak).toBe(8);
    expect(out).toEqual(items.map((n) => n * 2));
  });

  it('stops starting work when told to and leaves the rest undefined', async () => {
    let started = 0;
    const out = await mapPool([1, 2, 3, 4, 5], 1, async (n) => ++started && n, () => started >= 2);
    expect(out).toEqual([1, 2, undefined, undefined, undefined]);
  });

  it('handles an empty list', async () => {
    expect(await mapPool([], 8, async (n: number) => n)).toEqual([]);
  });
});
