/** Backup poll while the 2-to-1 confirmation socket is down. */
export const MY_CONFIRMATION_DISCONNECTED_POLL_MS = 30_000;
export const MY_CONFIRMATION_DISCONNECTED_BACKOFF_MS = 60_000;

/**
 * While the socket is up, `TWO_TO_ONE_CONFIRM_REQUEST` opens the popup.
 * Poll only after the socket drops, and slow down further if those fetches fail.
 */
export const myConfirmationRefetchInterval = ({
  enabled,
  socketConnected,
  fetchFailureCount
}: {
  enabled: boolean;
  socketConnected: boolean;
  fetchFailureCount: number;
}): number | false => {
  if (!enabled || socketConnected) return false;
  return fetchFailureCount > 0
    ? MY_CONFIRMATION_DISCONNECTED_BACKOFF_MS
    : MY_CONFIRMATION_DISCONNECTED_POLL_MS;
};
