import axios from 'axios';

import { TimeoutError } from './withTimeout';

/**
 * Upper bound for one access-token refresh (refresh-token read, the
 * `POST /auth/refresh-token` call and storing the new tokens).
 *
 * Every request that gets a 401 while a refresh is running waits in a queue
 * until that refresh settles. Without a bound, a hung refresh keeps every
 * queued request (and every query waiting on one, e.g. the DSP dashboard
 * announcements and shift sync) pending forever, so `/dsp/main` stays on
 * "Loading shift" and skeleton tiles (#968).
 */
export const TOKEN_REFRESH_TIMEOUT_MS = 15_000;

/**
 * True when a refresh failed only because it did not finish in time (hung
 * storage or a request that timed out without a response). Such a failure
 * says nothing about the session itself, so the user is not signed out for
 * it; the waiting requests fail and their screens show an error instead.
 */
export function isTokenRefreshTimeout(error: unknown): boolean {
  if (error instanceof TimeoutError) return true;
  if (!axios.isAxiosError(error) || error.response) return false;
  return error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT';
}
