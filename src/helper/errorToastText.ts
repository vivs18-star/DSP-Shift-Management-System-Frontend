/** Maps raw API / framework errors to user-facing auth messages. */
export const normalizeApiErrorMessage = (message: string): string => {
  if (/throttlerexception/i.test(message)) {
    return 'Too many requests. Please wait a minute and try again.';
  }
  return message;
};

/** Cleans a raw backend message for display in an error toast. */
export const toErrorToastText = (
  raw: string | undefined,
  fallback: string
): string =>
  normalizeApiErrorMessage(
    raw?.replaceAll('"', '')?.replaceAll('_', ' ')?.trim() || fallback
  );
