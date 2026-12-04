import { useEffect, useState } from 'react';

import { SHIFT_STATUS_LOADING_MAX_MS } from './shiftStatusGate';

/**
 * Clock for the QA-forced never-answering shift status check
 * (`?qaShiftStatus=loading`, #1122). Shared by every mount (header pill and
 * Main CTA) so a remount cannot restart the spinner; Retry restarts it.
 */
let qaForcedLoadingSince: number | null = null;
const listeners = new Set<() => void>();

/** Restarts the forced "Loading shift" spinner (Retry in the QA state). */
export function restartQaForcedLoadingClock(now = Date.now()): void {
  qaForcedLoadingSince = now;
  listeners.forEach((listener) => listener());
}

/** Forget the clock (tests). */
export function resetQaForcedLoadingClock(): void {
  qaForcedLoadingSince = null;
}

/**
 * True once the forced load has shown "Loading shift" for the normal spinner
 * budget, so the forced state ends on Clock In + Retry like a real hung check.
 */
export function useQaForcedLoadingCap(
  active: boolean,
  budgetMs: number = SHIFT_STATUS_LOADING_MAX_MS
): boolean {
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!active) return;
    const rerender = () => setTick((tick) => tick + 1);
    listeners.add(rerender);
    if (qaForcedLoadingSince === null) qaForcedLoadingSince = Date.now();
    const remaining = budgetMs - (Date.now() - qaForcedLoadingSince);
    // Already spent: nothing to wait for (avoids a re-render loop).
    const timer =
      remaining > 0 ? setTimeout(rerender, remaining) : undefined;
    return () => {
      if (timer !== undefined) clearTimeout(timer);
      listeners.delete(rerender);
    };
  });

  if (!active) return false;
  if (qaForcedLoadingSince === null) return false;
  return Date.now() - qaForcedLoadingSince >= budgetMs;
}
