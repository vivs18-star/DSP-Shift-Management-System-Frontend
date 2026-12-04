import { isAxiosError } from 'axios';

export type SafeErrorSummary = {
  status?: number;
  message: string;
};

/**
 * Reduces an error to its HTTP status and a short message (FE-08).
 *
 * Auth failures must never log the raw error: an AxiosError carries the
 * request config (refresh token / password in `config.data`, the bearer
 * token in headers) and the full response body, and console errors are
 * forwarded to Sentry.
 */
export function summarizeError(error: unknown): SafeErrorSummary {
  if (isAxiosError(error)) {
    return {
      status: error.response?.status,
      message: error.message || 'Request failed'
    };
  }
  if (error instanceof Error) {
    return { message: error.message || error.name };
  }
  if (typeof error === 'string') {
    return { message: error };
  }
  return { message: 'Unknown error' };
}
