import { SHIFT_STATUS } from '@constant/index';
import { findActiveShift } from '@features/Caregiver/MyShift/myShiftHubUtils';

import type { MyShiftVisit } from '@features/Caregiver/MyShift/myShiftHubTypes';

const getVisitId = (visit: MyShiftVisit): string | null => {
  const id = visit.id ?? visit.tempId;
  return id != null ? String(id) : null;
};

/**
 * Resolves which local visit Current Shift should display: prefer an exact
 * match on the `visitId` query param (set by the clock-in soft-nav), falling
 * back to the newest RUNNING visit in IndexedDB so a page refresh/direct
 * visit still lands on the active shift.
 */
export function resolveActiveVisit(
  visits: MyShiftVisit[],
  requestedVisitId?: string | null
): MyShiftVisit | undefined {
  if (requestedVisitId) {
    const match = visits.find(
      (visit) =>
        getVisitId(visit) === requestedVisitId &&
        visit.status === SHIFT_STATUS.RUNNING &&
        !visit.endedAt
    );
    if (match) return match;
  }

  return findActiveShift(visits);
}

type ActiveShiftLoadingInput = {
  isLoading: boolean;
  isSyncing: boolean;
  isOnline: boolean;
  synced: boolean;
  isRunning: boolean;
  visitCount: number;
  /**
   * The first sync of the session finished (or failed, or timed out). Once
   * true there is nothing left worth waiting for: show what IndexedDB has,
   * which for a DSP with no visits is the "No active shift" state.
   */
  initialSyncSettled?: boolean;
};

/**
 * Wait for the first visit snapshot before choosing idle vs running UI.
 * Do not unmount the idle list during later background syncs — that resets
 * client-side pagination and filter state. Never wait past the first sync
 * settling, so a hung request cannot leave the page loading forever.
 */
export const shouldShowActiveShiftLoading = ({
  isLoading,
  isSyncing,
  isOnline,
  synced,
  isRunning,
  visitCount,
  initialSyncSettled = false
}: ActiveShiftLoadingInput): boolean => {
  if (isRunning || visitCount > 0) return false;
  // Past the first-sync failsafe nothing is worth waiting on any more — not
  // even a local IndexedDB read that never resolves (e.g. a blocked upgrade).
  if (initialSyncSettled) return false;
  return isLoading || isSyncing || (isOnline && !synced);
};
