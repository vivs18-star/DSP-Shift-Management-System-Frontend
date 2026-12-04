import axios, { AxiosError } from 'axios';

import { TimeoutError, withTimeout } from './withTimeout';

/**
 * Upper bound for one DSP announcements feed load, auth handling included
 * (token read, a queued token refresh and the `GET /announcements/me` call).
 */
export const MY_ANNOUNCEMENTS_QUERY_TIMEOUT_MS = 20_000;

/**
 * Runs one feed load and fails it with a {@link TimeoutError} when it has not
 * settled in time. Without this bound a request stuck before axios's own
 * timeout applies keeps the query pending, and the `/dsp/main` card under
 * Clock In stays on its skeleton tiles forever (#1025).
 */
export function loadMyAnnouncementsBounded<T>(
  load: () => Promise<T>,
  ms = MY_ANNOUNCEMENTS_QUERY_TIMEOUT_MS
): Promise<T> {
  return withTimeout(load(), ms, 'Loading announcements');
}

/**
 * Coerces a feed payload into a list. A 200 with a `null` / missing `data`
 * (or a `{ rows }` wrapper) settles as an empty feed, so the `/dsp/main` card
 * shows its "no announcements" message instead of failing the query or
 * rendering nothing (#1025).
 */
export function toAnnouncementFeedList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object' && 'rows' in data) {
    const { rows } = data as { rows?: unknown };
    if (Array.isArray(rows)) return rows as T[];
  }
  return [];
}

type FeedEnvelope = { data?: unknown; message?: string; success?: boolean };

/** Normalises the `GET /announcements/me` envelope so `data` is always a list. */
export function normalizeMyAnnouncementsEnvelope<T>(
  envelope: FeedEnvelope | null | undefined
): { data: T[]; message?: string; success?: boolean } {
  return {
    message: envelope?.message,
    success: envelope?.success,
    data: toAnnouncementFeedList<T>(envelope?.data)
  };
}

/** True for a load that failed only because it ran out of time. */
function isTimeoutFailure(error: unknown): boolean {
  if (error instanceof TimeoutError) return true;
  if (!axios.isAxiosError(error) || error.response) return false;
  return error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT';
}

/**
 * Retry policy for the feed: a timed-out load or a 401 is not retried (that
 * would add another long wait on the skeleton). The card shows its error and
 * Retry button instead. Other failures get one retry, the app default.
 */
export function shouldRetryMyAnnouncements(
  failureCount: number,
  error: Error
): boolean {
  if (isTimeoutFailure(error)) return false;
  if (error instanceof AxiosError && error.response?.status === 401) {
    return false;
  }
  return failureCount < 1;
}
