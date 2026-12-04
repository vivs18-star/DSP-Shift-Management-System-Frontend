/** Raised when a promise wrapped by {@link withTimeout} does not settle in time. */
export class TimeoutError extends Error {
  constructor(label: string, ms: number) {
    super(`${label} timed out after ${ms}ms`);
    this.name = 'TimeoutError';
  }
}

/**
 * Settles with `promise`, or rejects with a {@link TimeoutError} when it has
 * not settled after `ms`. Used on IndexedDB / WebCrypto reads that can hang
 * forever (e.g. a blocked database upgrade), so the UI waiting on them can
 * leave its loading state instead of spinning indefinitely.
 */
export function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  label = 'Operation'
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new TimeoutError(label, ms)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer !== undefined) clearTimeout(timer);
  });
}
