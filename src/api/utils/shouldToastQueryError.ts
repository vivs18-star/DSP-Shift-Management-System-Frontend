import { isSessionInvalidating } from '@api/sessionInvalidation';
import axios, { AxiosError } from 'axios';

interface BackendErrorBody {
  success?: false;
  message?: string | string[] | { message?: string };
}

/**
 * Skip toast spam for expected auth / RBAC noise:
 * - 403: parallel RBAC denials on route load
 * - 401 / session invalidating: expired session fires dozens of queries before logout
 * - axios cancel after tokens are cleared
 */
export const shouldToastQueryError = (error: unknown): boolean => {
  if (isSessionInvalidating()) return false;
  if (axios.isCancel(error)) return false;
  if (!(error instanceof AxiosError)) return true;
  const status = error.response?.status;
  return status !== 403 && status !== 401;
};

/**
 * Background reads that never reached the server (offline / DNS / dropped
 * connection) have no message worth showing — only a generic "Something went
 * wrong" per poll. Offline UI already signals connectivity.
 */
export const shouldToastBackgroundQueryError = (error: unknown): boolean => {
  if (error instanceof AxiosError && !error.response) return false;
  return shouldToastQueryError(error);
};

/**
 * `message` can be a plain string, a validation array, or a structured object
 * (e.g. blackout rejections carry a machine-readable code alongside the text).
 */
export const getErrorToastMessage = (error: unknown): string => {
  if (!(error instanceof AxiosError)) {
    return error instanceof Error && error.message.trim()
      ? error.message
      : 'Something went wrong';
  }
  const raw = (error.response?.data as BackendErrorBody | undefined)?.message;
  if (typeof raw === 'string' && raw.trim()) return raw;
  if (Array.isArray(raw) && typeof raw[0] === 'string') return raw[0];
  if (
    raw &&
    typeof raw === 'object' &&
    !Array.isArray(raw) &&
    typeof raw.message === 'string'
  ) {
    return raw.message;
  }
  return 'Something went wrong';
};
