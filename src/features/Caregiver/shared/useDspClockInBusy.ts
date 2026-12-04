import { useCallback, useMemo, useState } from 'react';

import { useLocalVisits, useMyActiveVisit } from '@api/newShift';
import { useGetMyProfile } from '@api/user';
import { SHIFT_STATUS } from '@constant/index';
import { useOfflineSync } from '@hooks/useOfflineFormSync';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import { useLocation } from 'react-router-dom';

import { resolveActiveVisit } from '../CurrentShift/currentShiftUtils';

import { useDspShiftModal } from './DspShiftModalProvider';
import {
  getShiftStatusLoadingBudgetMs,
  isShiftStatusGateLoading,
  type ShiftStatusGateInput
} from './shiftStatusGate';
import { readShiftStatusQaOverride } from './shiftStatusQaOverride';
import {
  restartQaForcedLoadingClock,
  useQaForcedLoadingCap
} from './useQaForcedLoadingCap';
import { useShiftStatusLoadingCap } from './useShiftStatusLoadingCap';

import type { MyShiftVisit } from '../MyShift/myShiftHubTypes';

/**
 * Shared Clock In gate for header + Main CTA.
 * Waits for local-visit hydrate / offline sync so we do not offer Clock In
 * while a RUNNING shift may still be loading from the server.
 */
export function useDspClockInBusy() {
  const { isLocationGating } = useDspShiftModal();
  const location = useLocation();
  const authUser = useAppSelector(currentUser);
  const { data: profile } = useGetMyProfile();
  const requestedVisitId = new URLSearchParams(location.search).get('visitId');
  const {
    isOnline,
    isSyncing,
    synced,
    reconciled,
    initialSyncSettled,
    triggerSync
  } = useOfflineSync();
  const { data: localVisitsResponse, isLoading: isLocalVisitsLoading } =
    useLocalVisits();

  const localVisits = useMemo(
    () =>
      (Array.isArray(localVisitsResponse)
        ? localVisitsResponse.filter(
            (visit) => Boolean(visit) && typeof visit === 'object'
          )
        : []) as MyShiftVisit[],
    [localVisitsResponse]
  );

  const runningShifts = localVisits.filter(
    (visit) => visit.status === SHIFT_STATUS.RUNNING && !visit.endedAt
  );
  const openShiftCount = localVisits.filter(
    (visit) =>
      !visit.endedAt &&
      (visit.status === SHIFT_STATUS.RUNNING ||
        visit.status === SHIFT_STATUS.PENDING_CLOCKIN)
  ).length;
  const canClockIntoAnotherClient =
    (profile?.allowOneToTwoCare ?? authUser.allowOneToTwoCare) === true &&
    openShiftCount < 2;
  const activeShift = useMemo(
    () =>
      resolveActiveVisit(
        localVisits.filter(
          (visit) => visit.status === SHIFT_STATUS.RUNNING && !visit.endedAt
        ),
        requestedVisitId
      ) ?? null,
    [localVisits, requestedVisitId]
  );

  // Wait on sync only until the first sync of the session settles (success,
  // failure or failsafe timeout): a hung request must not pin the button on
  // "Loading shift" forever. When the server already confirmed there is no
  // running shift, stop waiting on the full sync at all (#1045).
  const [qaOverride] = useState(readShiftStatusQaOverride);
  const shouldAskServer = isOnline && !initialSyncSettled;
  const {
    data: serverActiveVisit,
    isSuccess: hasServerAnswer,
    isError: serverCheckFailed,
    refetch: refetchServerActiveVisit
  } = useMyActiveVisit(authUser.id ?? '', shouldAskServer);
  const serverActiveShift: ShiftStatusGateInput['serverActiveShift'] =
    qaOverride === 'error'
      ? 'failed'
      : serverCheckFailed && !hasServerAnswer
        ? 'failed'
        : !hasServerAnswer
          ? 'unknown'
          : serverActiveVisit && typeof serverActiveVisit === 'object'
            ? 'running'
            : 'none';
  const gateInput: ShiftStatusGateInput = {
    initialSyncSettled,
    isLocalVisitsLoading,
    isSyncing,
    isOnline,
    reconciled,
    synced,
    hasLocalActiveShift: Boolean(activeShift),
    serverActiveShift
  };
  const isGateWaiting = isShiftStatusGateLoading(gateInput);
  const loadingTimedOut = useShiftStatusLoadingCap(
    authUser.id ?? '',
    isGateWaiting,
    initialSyncSettled,
    getShiftStatusLoadingBudgetMs(serverActiveShift)
  );
  const qaLoadingTimedOut = useQaForcedLoadingCap(qaOverride === 'loading');
  const isQaForcedLoading = qaOverride === 'loading' && !qaLoadingTimedOut;
  const isShiftStatusLoading =
    isQaForcedLoading ||
    (qaOverride !== 'loading' &&
      isShiftStatusGateLoading({
        ...gateInput,
        loadingTimedOut
      }));

  // The server check failed before the first sync settled, so the screen
  // cannot tell whether a shift is running. Clock In stays available from the
  // device's own data, and `/dsp/main` offers Retry instead of a silent
  // fallback (#1122). A slow check that merely hit the spinner budget keeps
  // the plain Clock In (unchanged behaviour).
  const shiftStatusError =
    qaOverride === 'error' ||
    (qaOverride === 'loading' && qaLoadingTimedOut) ||
    (qaOverride === null &&
      !initialSyncSettled &&
      !isShiftStatusLoading &&
      serverActiveShift === 'failed');

  const retryShiftStatus = useCallback(() => {
    if (qaOverride === 'loading') {
      restartQaForcedLoadingClock();
      return;
    }
    // Forced error: still refetch like a real Retry; the state stays forced
    // until the page is loaded with `?qaShiftStatus=off`.
    void refetchServerActiveVisit();
    triggerSync();
  }, [qaOverride, refetchServerActiveVisit, triggerSync]);

  return {
    activeShift,
    runningShifts,
    canClockIntoAnotherClient,
    localVisits,
    isLocationGating,
    isShiftStatusLoading,
    shiftStatusError,
    retryShiftStatus,
    isClockInBusy: isLocationGating || isShiftStatusLoading
  };
}
