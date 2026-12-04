/** Re-fetch a short window so in-flight edits and second-truncated epochs are not skipped. */
export const VISIT_SYNC_OVERLAP_MS = 60 * 1000;

type Timestamped = {
  updatedAt?: string | Date | null;
  deletedAt?: string | Date | null;
};

function toMillis(value: string | Date | null | undefined): number | null {
  if (value == null || value === '') return null;
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? null : ms;
}

function applyOverlap(ms: number): string {
  return new Date(Math.max(0, ms - VISIT_SYNC_OVERLAP_MS)).toISOString();
}

/**
 * Next visit-sync watermark. Prefer the server's syncedAt so device clock skew
 * and empty delta pages cannot jump past in-flight server edits.
 */
export function resolveVisitSyncWatermark(opts: {
  syncedAt?: string | Date | null;
  visits?: Timestamped[] | null;
}): string {
  const syncedMs = toMillis(opts.syncedAt ?? null);
  if (syncedMs != null) {
    return applyOverlap(syncedMs);
  }

  let maxMs = 0;
  for (const visit of opts.visits ?? []) {
    const updated = toMillis(visit?.updatedAt);
    const deleted = toMillis(visit?.deletedAt);
    const candidate = Math.max(updated ?? 0, deleted ?? 0);
    if (candidate > maxMs) maxMs = candidate;
  }

  if (maxMs > 0) {
    return applyOverlap(maxMs);
  }

  // Last resort when the server omitted syncedAt and returned no rows.
  return applyOverlap(Date.now());
}
