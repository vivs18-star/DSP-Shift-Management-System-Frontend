import { normalizeApiErrorMessage } from '@helper/errorToastText';
import { isAxiosError } from 'axios';

/** Shown when sign-in fails and there is no server message to show instead. */
export const LOGIN_FAILURE_FALLBACK_MESSAGE =
  'Could not sign in. Please try again.';

/** Shown when the API refuses the credentials without a usable message. */
export const LOGIN_REFUSED_FALLBACK_MESSAGE = 'Invalid email or password.';

/** Shown when the sign-in request never reached the API. */
export const LOGIN_NETWORK_FAILURE_MESSAGE =
  'Could not sign in: the server could not be reached. Check your connection and try again.';

/** Reads a usable message from an API error body (`message` may be a list). */
const readServerMessage = (data: unknown): string | undefined => {
  if (!data || typeof data !== 'object') return undefined;
  const raw = (data as { message?: unknown }).message;
  const first = Array.isArray(raw)
    ? raw.find((item) => typeof item === 'string' && item.trim())
    : raw;
  if (typeof first === 'string' && first.trim()) {
    return normalizeApiErrorMessage(first.trim());
  }
  return undefined;
};

/**
 * Message for a sign-in failure that happened after `POST /auth/login`
 * answered (token storage, offline-store claim, or an answer without
 * `data.token` / `data.user`). Uses the server's `message` when the error is
 * an API error carrying one; never exposes raw client-side error text.
 */
export const getLoginFailureMessage = (error?: unknown): string => {
  if (isAxiosError<{ message?: unknown }>(error)) {
    const message = error.response?.data?.message;
    if (typeof message === 'string' && message.trim()) {
      return message.trim();
    }
  }
  return LOGIN_FAILURE_FALLBACK_MESSAGE;
};

/**
 * Message for a `POST /auth/login` request the API refused (wrong or made-up
 * credentials, rate limit, …) or that never reached it. Prefers the server's
 * own `message`; falls back to a refusal message for 400 / 401 / 404 answers,
 * a connection message when there was no answer, and a generic one otherwise.
 */
export const getSignInRefusalMessage = (error: unknown): string => {
  if (!isAxiosError(error)) return LOGIN_FAILURE_FALLBACK_MESSAGE;
  if (!error.response) return LOGIN_NETWORK_FAILURE_MESSAGE;
  const serverMessage = readServerMessage(error.response.data);
  if (serverMessage) return serverMessage;
  const { status } = error.response;
  if (status === 400 || status === 401 || status === 404) {
    return LOGIN_REFUSED_FALLBACK_MESSAGE;
  }
  if (status === 429) {
    return 'Too many requests. Please wait a minute and try again.';
  }
  return LOGIN_FAILURE_FALLBACK_MESSAGE;
};
