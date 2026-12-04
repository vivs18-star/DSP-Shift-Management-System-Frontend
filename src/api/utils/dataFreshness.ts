/**
 * Data older than this is shown as stale. Matches the API's default
 * `OFFLINE_CACHE_STALE_MINUTES` (60) used for the DSP offline cache.
 */
export const DEFAULT_STALE_AFTER_MS = 60 * 60 * 1000;

export type DataFreshnessInput = {
  /** React Query `dataUpdatedAt` (ms epoch); 0 when nothing was ever loaded. */
  dataUpdatedAt: number;
  /** Current time (ms epoch). */
  now: number;
  isOnline: boolean;
  /** The last fetch failed, so what is on screen is the cached copy. */
  isError?: boolean;
  staleAfterMs?: number;
};

export type DataFreshnessReason = 'offline' | 'refreshFailed' | 'old' | null;

/**
 * Why the data on screen should carry a stale marker, or `null` when it is
 * fresh. Nothing loaded yet (`dataUpdatedAt` 0) is never "stale": there is no
 * cached copy to warn about.
 */
export const getDataFreshnessReason = ({
  dataUpdatedAt,
  now,
  isOnline,
  isError = false,
  staleAfterMs = DEFAULT_STALE_AFTER_MS
}: DataFreshnessInput): DataFreshnessReason => {
  if (!dataUpdatedAt || dataUpdatedAt <= 0) return null;
  if (!isOnline) return 'offline';
  if (isError) return 'refreshFailed';
  if (now - dataUpdatedAt >= staleAfterMs) return 'old';
  return null;
};
