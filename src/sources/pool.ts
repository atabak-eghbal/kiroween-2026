export const MAX_IN_FLIGHT = 8;

/**
 * Maps `items` with at most `limit` calls in flight, preserving order. Once `stop()` returns true no further call
 * starts and the remaining slots stay `undefined`, which lets the caller mark them unknown.
 */
export async function mapPool<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>, stop: () => boolean = () => false): Promise<(R | undefined)[]> {
  const results: (R | undefined)[] = new Array<R | undefined>(items.length).fill(undefined);
  let next = 0;
  const worker = async (): Promise<void> => {
    while (!stop()) {
      const index = next++;
      if (index >= items.length) return;
      results[index] = await fn(items[index] as T);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}
