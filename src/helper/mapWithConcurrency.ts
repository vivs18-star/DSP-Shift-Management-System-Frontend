/**
 * Like `Promise.all(items.map(fn))`, but runs at most `limit` calls at once.
 * Results keep the order of `items`. A rejection rejects the whole call, as
 * `Promise.all` does.
 */
export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  const safeLimit = Math.floor(limit) || 1;
  const workerCount = Math.max(1, Math.min(safeLimit, items.length));
  let next = 0;

  const worker = async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await fn(items[index], index);
    }
  };

  await Promise.all(Array.from({ length: workerCount }, worker));
  return results;
}
