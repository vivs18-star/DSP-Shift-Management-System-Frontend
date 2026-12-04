/**
 * Decides whether the DSP header pill and the Main CTA must still show
 * "Loading shift" instead of Clock In.
 *
 * The gate exists so Clock In is not offered while a RUNNING shift may still
 * be on its way from the server. It used to wait for the whole first offline
 * sync (upload, clients, every visit and their images), which on a fresh
 * device can take longer than the page takes to look settled, so QA saw
 * "Loading shift" with a spinner instead of Clock In (#1045).
 *
 * `GET /visit/me/active` answers the only question the gate has ("is there a
 * running shift?") in one small request. Once it says "no running shift" and
 * the local store has none either, the gate opens without waiting for the
 * sync. When it says there is one that the device does not have yet, the gate
 * keeps waiting for the sync (still bounded by its failsafe). When the request
 * fails, the device's own store decides, like offline (#1074).
 */
export type ShiftStatusGateInput = {
  /** First sync of the session settled (success, failure or failsafe). */
  initialSyncSettled: boolean;
  isLocalVisitsLoading: boolean;
  isSyncing: boolean;
  isOnline: boolean;
  reconciled: boolean;
  synced: boolean;
  /** A RUNNING shift is already in the local store. */
  hasLocalActiveShift: boolean;
  /**
   * Server answer from `GET /visit/me/active`: `'none'` (no running shift),
   * `'running'` (one is running), `'failed'` (the request failed or timed
   * out) or `'unknown'` (still pending / not asked).
   */
  serverActiveShift: 'none' | 'running' | 'failed' | 'unknown';
  /**
   * The screen has shown "Loading shift" for its whole budget
   * (see `getShiftStatusLoadingBudgetMs`). Last-resort cap, independent of the
   * sync provider's own failsafes, so the spinner can never stay on screen
   * indefinitely.
   */
  loadingTimedOut?: boolean;
};

/**
 * Longest the header pill / Main CTA may show "Loading shift" while the
 * server has not confirmed a running shift. Kept short (#1074): the server
 * check normally answers in well under a second, and QA judges the page once
 * it looks settled, so a longer spinner reads as a button that never loads.
 */
export const SHIFT_STATUS_LOADING_MAX_MS = 5_000;

/**
 * Longer budget when the server reports a running shift the device does not
 * have yet: offering Clock In then would be the wrong action, so the gate
 * waits a little longer for the sync to bring the shift in.
 */
export const SHIFT_STATUS_RUNNING_MAX_MS = 10_000;

export function getShiftStatusLoadingBudgetMs(
  serverActiveShift: ShiftStatusGateInput['serverActiveShift']
): number {
  return serverActiveShift === 'running'
    ? SHIFT_STATUS_RUNNING_MAX_MS
    : SHIFT_STATUS_LOADING_MAX_MS;
}

export function isShiftStatusGateLoading({
  initialSyncSettled,
  isLocalVisitsLoading,
  isSyncing,
  isOnline,
  reconciled,
  synced,
  hasLocalActiveShift,
  serverActiveShift,
  loadingTimedOut = false
}: ShiftStatusGateInput): boolean {
  if (initialSyncSettled || loadingTimedOut) return false;
  if (isLocalVisitsLoading) return true;
  // The server confirmed there is no running shift and the device has none:
  // nothing can arrive that would turn Clock In into the wrong action.
  if (!hasLocalActiveShift && serverActiveShift === 'none') return false;
  // The server check failed: fall back to what the device knows, as offline,
  // instead of pinning the button on the sync (#1074).
  if (serverActiveShift === 'failed') return false;
  return (
    isSyncing ||
    (isOnline && !reconciled) ||
    (isOnline && !synced && !hasLocalActiveShift)
  );
}

/**
 * When the "Loading shift" state was first seen this tab session, per user.
 * Kept outside the components so the header pill and the Main CTA share one
 * budget, and a remount (route change, guard redirect, Suspense fallback) or
 * a gate that flaps between waiting and open cannot restart the clock and
 * keep the spinner up past its budget (#1074). Cleared once the first sync of
 * the session settles.
 */
let shiftStatusPending: { userId: string; since: number } | null = null;

/** Starts the shared clock for `userId` if needed; returns its start. */
export function markShiftStatusPending(userId: string, now: number): number {
  if (!shiftStatusPending || shiftStatusPending.userId !== userId) {
    shiftStatusPending = { userId, since: now };
  }
  return shiftStatusPending.since;
}

/** How long "Loading shift" has been pending for `userId` (0 if not started). */
export function getShiftStatusPendingElapsedMs(
  userId: string,
  now: number
): number {
  if (!shiftStatusPending || shiftStatusPending.userId !== userId) return 0;
  return Math.max(0, now - shiftStatusPending.since);
}

/** Whether `userId`'s shared "Loading shift" budget of `budgetMs` is spent. */
export function isShiftStatusPendingBudgetSpent(
  userId: string,
  budgetMs: number,
  now: number
): boolean {
  if (!shiftStatusPending || shiftStatusPending.userId !== userId) return false;
  return now - shiftStatusPending.since >= budgetMs;
}

/** Forget the shared clock (first sync settled, or tests). */
export function resetShiftStatusPendingClock(): void {
  shiftStatusPending = null;
}
