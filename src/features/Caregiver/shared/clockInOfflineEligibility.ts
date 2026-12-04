import { isAxiosError } from 'axios';

/**
 * MED-BUG-15: queue a clock-in as local RUNNING only when the request never
 * received an HTTP response (offline / timeout / DNS). A 403, unknown 400, or
 * 5xx body means the server spoke — do not invent a running shift.
 */
export function isClockInOfflineEligibleError(err: unknown): boolean {
  if (!isAxiosError(err)) return true;
  return err.response == null;
}
