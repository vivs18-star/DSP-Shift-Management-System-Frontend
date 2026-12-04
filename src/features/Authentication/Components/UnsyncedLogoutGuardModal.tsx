import { useCallback, useEffect, useRef, useState } from 'react';

import { isAwaitingSync } from '@helper/visitSyncOutcome';
import { useOfflineSync } from '@hooks/useOfflineFormSync';
import {
  confirmationModalBodyClassName,
  confirmationModalCancelButtonClassName,
  confirmationModalConfirmDangerClassName,
  confirmationModalConfirmPrimaryClassName,
  confirmationModalFooterClassName,
  confirmationModalFooterInnerClassName,
  confirmationModalIconWrapClassName,
  confirmationModalOverlayClassName,
  confirmationModalShellClassName
} from '@lib/Common/confirmationModalStyles';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import clsx from 'clsx';

import { getUnsyncedForms } from '@/db';

import { logoutGuard, type LogoutGuardState } from '../logoutGuard';
import { finalizeLogout } from '../utils';

/** Stop waiting on a sync that is not finishing, so the dialog cannot hang. */
const SYNC_TIMEOUT_MS = 30_000;

async function countLogoutQueue(): Promise<{
  pending: number;
  rejected: number;
}> {
  const unsynced = await getUnsyncedForms();
  return {
    pending: unsynced.filter(isAwaitingSync).length,
    rejected: unsynced.filter((item) => item.syncRejection).length
  };
}

/**
 * Shown when a caregiver logs out with shifts still queued on the device.
 * Logout used to clear IndexedDB immediately, destroying that work silently.
 */
const UnsyncedLogoutGuardModal = () => {
  const [state, setState] = useState<LogoutGuardState>(logoutGuard.getState());
  const [isSyncAttempt, setIsSyncAttempt] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const { isSyncing, isOnline, triggerSync } = useOfflineSync();
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => logoutGuard.subscribe(setState), []);

  const clearTimer = useCallback(() => {
    if (timeoutRef.current != null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  // triggerSync returns void, so completion is observed rather than awaited.
  // Keeping it at arm's length means the background sync path is untouched.
  useEffect(() => {
    if (!isSyncAttempt || isSyncing) return;

    let cancelled = false;
    void (async () => {
      try {
        const { pending, rejected } = await countLogoutQueue();
        if (cancelled) return;
        logoutGuard.setCounts(pending, rejected);
        // Logout wipes the local database, so it finishes on its own only
        // when nothing is left. Rejected rows never upload; the caregiver
        // has to discard them on purpose.
        if (pending === 0 && rejected === 0) {
          clearTimer();
          await finalizeLogout();
          return;
        }
        if (pending > 0) {
          setSyncError(
            'Some shifts still could not be uploaded. Try again once you have a stronger connection.'
          );
        }
      } catch {
        if (!cancelled) setSyncError('Could not check the sync queue.');
      } finally {
        if (!cancelled) {
          clearTimer();
          setIsSyncAttempt(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isSyncAttempt, isSyncing, clearTimer]);

  const handleSyncNow = () => {
    setSyncError(null);
    setIsSyncAttempt(true);
    timeoutRef.current = window.setTimeout(() => {
      setIsSyncAttempt(false);
      setSyncError('Syncing is taking longer than expected.');
    }, SYNC_TIMEOUT_MS);
    triggerSync();
  };

  const handleDiscardAndLogout = () => {
    clearTimer();
    logoutGuard.close();
    void finalizeLogout();
  };

  const handleCancel = () => {
    clearTimer();
    setIsSyncAttempt(false);
    setSyncError(null);
    logoutGuard.close();
  };

  if (!state.open) return null;

  const busy = isSyncAttempt || isSyncing;
  const pendingLabel = state.pendingCount === 1 ? 'shift' : 'shifts';
  const rejectedLabel = state.rejectedCount === 1 ? 'shift' : 'shifts';

  return (
    <Modal
      isOpen
      onClose={handleCancel}
      hideCloseButton
      width="custom"
      parentClassName={confirmationModalOverlayClassName}
      className={confirmationModalShellClassName}
      modalBodyRGClassName={confirmationModalBodyClassName}
      footerClassName={confirmationModalFooterClassName}
      footerInnerClassName={clsx(
        confirmationModalFooterInnerClassName,
        'flex-col gap-2 sm:flex-row'
      )}
      footer={
        <>
          <button
            type="button"
            onClick={handleCancel}
            className={confirmationModalCancelButtonClassName}
          >
            Stay signed in
          </button>
          <button
            type="button"
            onClick={handleDiscardAndLogout}
            disabled={busy}
            className={clsx(
              confirmationModalConfirmDangerClassName,
              busy && 'pointer-events-none opacity-60'
            )}
          >
            Log out and discard
          </button>
          <button
            type="button"
            onClick={handleSyncNow}
            disabled={busy || !isOnline || state.pendingCount === 0}
            className={clsx(
              confirmationModalConfirmPrimaryClassName,
              (busy || !isOnline || state.pendingCount === 0) &&
                'pointer-events-none opacity-60'
            )}
          >
            {busy ? 'Syncing…' : 'Sync now'}
          </button>
        </>
      }
    >
      <div className="flex flex-col items-center gap-4 text-center">
        <div
          className={clsx(
            confirmationModalIconWrapClassName,
            'bg-red-500/10 dark:bg-red-950/30'
          )}
        >
          <Icon
            name="alerttriangle"
            strokeWidth="2"
            className="icon-wrapper h-6 w-6 text-red"
          />
        </div>
        <div className="flex max-w-[340px] flex-col gap-2">
          <h3 className="text-lg font-semibold leading-7 text-foreground sm:text-xl">
            {state.pendingCount + state.rejectedCount} shift
            {state.pendingCount + state.rejectedCount === 1 ? '' : 's'} still on
            this device
          </h3>
          {state.pendingCount > 0 ? (
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              {state.pendingCount === 1
                ? '1 shift has not reached the server yet. Logging out now erases it from this device permanently.'
                : `${state.pendingCount} ${pendingLabel} have not reached the server yet. Logging out now erases them from this device permanently.`}
            </p>
          ) : null}
          {state.rejectedCount > 0 ? (
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              {state.rejectedCount} {rejectedLabel}{' '}
              {state.rejectedCount === 1 ? 'was' : 'were'} rejected by the
              server and will be deleted.
            </p>
          ) : null}
          {!isOnline ? (
            <p className="text-sm text-muted-foreground">
              You are offline, so these cannot be uploaded right now.
            </p>
          ) : null}
          {syncError ? (
            <p className="text-sm text-red" role="alert">
              {syncError}
            </p>
          ) : null}
        </div>
      </div>
    </Modal>
  );
};

export default UnsyncedLogoutGuardModal;
