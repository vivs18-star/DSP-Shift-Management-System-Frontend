import { presignedUrlExpiresAt } from './preserveAnnouncementImageUrls';

/**
 * Tab-session copy of the last DSP announcements feed (#1055).
 *
 * The `/dsp/main` card under Clock In waits on `GET /announcements/me`
 * every time the page is loaded from scratch: a reload, the 404 page's
 * "Go To Dashboard" (which may do a full page load), a route-guard redirect.
 * On a busy start (first sync, token decrypt, many parallel requests) that
 * request can take several seconds, so the card sat on its placeholders or
 * its "taking longer than usual" message although this tab had shown the
 * same announcements moments before.
 *
 * The last successful feed is kept in sessionStorage, keyed by user, and
 * seeds the query on the next load: the card shows those announcements at
 * once and the query refetches them in the background (the seed is dated by
 * when it was saved, so it is stale and refetched on mount). sessionStorage
 * is per tab and cleared on logout; another account signing in within the
 * same tab never sees it because the user id must match.
 */
export const MY_ANNOUNCEMENTS_CACHE_KEY = 'rg-my-announcements-feed';

/** A saved feed older than this is not shown (it is refetched as usual). */
export const MY_ANNOUNCEMENTS_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

type CacheEntry = {
  userId: string;
  savedAt: number;
  rows: unknown[];
};

export type CachedMyAnnouncements<T> = {
  rows: T[];
  savedAt: number;
};

const isCacheEntry = (value: unknown): value is CacheEntry => {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<CacheEntry>;
  return (
    typeof candidate.userId === 'string' &&
    typeof candidate.savedAt === 'number' &&
    Number.isFinite(candidate.savedAt) &&
    Array.isArray(candidate.rows) &&
    candidate.rows.every(
      (row) =>
        Boolean(row) &&
        typeof row === 'object' &&
        typeof (row as { id?: unknown }).id === 'string'
    )
  );
};

const getStorage = (): Storage | null => {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null;
  }
};

/** The feed saved for `userId` in this tab, or `null` when none is usable. */
export function readCachedMyAnnouncements<T>(
  userId: string | null | undefined,
  now: number = Date.now()
): CachedMyAnnouncements<T> | null {
  if (!userId) return null;
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(MY_ANNOUNCEMENTS_CACHE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isCacheEntry(parsed) || parsed.userId !== userId) return null;
    const age = now - parsed.savedAt;
    if (age < 0 || age > MY_ANNOUNCEMENTS_CACHE_MAX_AGE_MS) return null;
    return { rows: parsed.rows as T[], savedAt: parsed.savedAt };
  } catch {
    return null;
  }
}

/** Saves a successful feed for `userId`; a no-op without a user or storage. */
export function writeCachedMyAnnouncements(
  userId: string | null | undefined,
  rows: readonly unknown[],
  now: number = Date.now()
): void {
  if (!userId) return;
  const storage = getStorage();
  if (!storage) return;
  try {
    const entry: CacheEntry = { userId, savedAt: now, rows: [...rows] };
    storage.setItem(MY_ANNOUNCEMENTS_CACHE_KEY, JSON.stringify(entry));
  } catch {
    // Quota or serialisation failure: the card simply loads as before.
  }
}

/** Forgets the saved feed (logout, tests). */
export function clearCachedMyAnnouncements(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(MY_ANNOUNCEMENTS_CACHE_KEY);
  } catch {
    // Storage unavailable: nothing to clear.
  }
}

/**
 * Drops signed image URLs that will have expired by the time the saved feed
 * is painted, so a card shows its plain image tile instead of a broken
 * picture until the background refetch brings a fresh URL.
 */
export function withoutExpiredImageUrls<T extends { imageUrl?: string | null }>(
  rows: readonly T[],
  now: number = Date.now()
): T[] {
  return rows.map((row) => {
    if (!row.imageUrl) return row;
    const expiresAt = presignedUrlExpiresAt(row.imageUrl);
    if (expiresAt == null || expiresAt - now > 0) return row;
    return { ...row, imageUrl: null } as T;
  });
}
