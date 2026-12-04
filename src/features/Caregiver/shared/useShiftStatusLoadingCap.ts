import { useEffect, useState } from 'react';

import {
  getShiftStatusPendingElapsedMs,
  isShiftStatusPendingBudgetSpent,
  markShiftStatusPending,
  resetShiftStatusPendingClock
} from './shiftStatusGate';

/**
 * Last-resort cap on the "Loading shift" spinner (#1045, #1074).
 *
 * True once the gate has been waiting for `budgetMs`, counted from when the
 * wait was first seen by any mount this session (shared by the header pill
 * and the Main CTA). The clock is not restarted by remounts or by the gate
 * flapping between waiting and open; it is only forgotten once the first sync
 * of the session settles. Before this, each mount (and each flap) got a fresh
 * 15s budget, so on `/dsp/main` the button could stay on "Loading shift" well
 * past the point the page looked settled.
 */
export function useShiftStatusLoadingCap(
  userId: string,
  waiting: boolean,
  initialSyncSettled: boolean,
  budgetMs: number
): boolean {
  // Re-render when the budget runs out; the answer itself is derived from the
  // shared clock so a longer budget (server reports a running shift) applies
  // as soon as it is known.
  const [, setTick] = useState(0);

  useEffect(() => {
    if (initialSyncSettled) {
      resetShiftStatusPendingClock();
      return;
    }
    if (!waiting) return;
    const now = Date.now();
    markShiftStatusPending(userId, now);
    const remaining = Math.max(
      0,
      budgetMs - getShiftStatusPendingElapsedMs(userId, now)
    );
    const timer = setTimeout(() => setTick((tick) => tick + 1), remaining);
    return () => clearTimeout(timer);
  }, [userId, waiting, initialSyncSettled, budgetMs]);

  if (initialSyncSettled || !waiting) return false;
  return isShiftStatusPendingBudgetSpent(userId, budgetMs, Date.now());
}
