import { useCallback, useEffect, useMemo, useState } from 'react';

import { useGetMyPendingConfirmation } from '@api/careSession';
import {
  useGetExternalTwoToOneStatus,
  useToggleExternalTwoToOne
} from '@api/newShift';
import { useGetClientById } from '@api/patient';
import { queryClient } from '@api/QueryProvider';
import { SHIFT_LOG_STATE } from '@constant/index';
import { ROUTES } from '@constant/routesPath';
import { useDspShiftModal } from '@features/Caregiver/shared/DspShiftModalProvider';
import Button from '@lib/Common/Button';
import { isAxiosError } from 'axios';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { updateFormOffline } from '@/db';
import { showToast } from '@/helper';

import {
  appendPauseLog,
  derivePauseState,
  formatElapsed,
  getOpenIntervalSeconds,
  getRunningShiftElapsedSeconds,
  getShiftId,
  mergeShiftLogs,
  writeSessionShiftLogs
} from './activeShiftControls';
import { useDspClockInBusy } from './useDspClockInBusy';

type HeaderBarSlot = 'leading' | 'trailing';

type DspActiveShiftHeaderBarProps = {
  /**
   * `leading` — Clock In on the top-left when not clocked in.
   * `trailing` — running clock / break / lunch / clock-out when clocked in.
   */
  slot?: HeaderBarSlot;
  /**
   * Compact (below-desktop) header: keep controls on one row so the TopBar
   * can scroll horizontally. Desktop keeps the original wrapping layout.
   */
  compact?: boolean;
};

export default function DspActiveShiftHeaderBar({
  slot = 'trailing',
  compact = false
}: DspActiveShiftHeaderBarProps) {
  const { t } = useTranslation('dsp');
  const navigate = useNavigate();
  const { openCreateShift, requestClockOut, isClockOutInProgress } =
    useDspShiftModal();
  const {
    activeShift,
    canClockIntoAnotherClient,
    isClockInBusy,
    isLocationGating,
    isShiftStatusLoading
  } = useDspClockInBusy();
  const activeShiftId = activeShift ? getShiftId(activeShift) : null;
  const activeClientId = activeShift?.clientId
    ? String(activeShift.clientId)
    : '';
  const { data: activeClient } = useGetClientById(
    activeClientId,
    Boolean(activeClientId)
  );
  const allowTwoToOneCare = useMemo(() => {
    const client =
      (activeClient as { data?: { allowTwoToOneCare?: boolean } } | undefined)
        ?.data ?? (activeClient as { allowTwoToOneCare?: boolean } | undefined);
    return client?.allowTwoToOneCare === true;
  }, [activeClient]);
  const { data: extStatus } = useGetExternalTwoToOneStatus(
    activeShiftId ?? '',
    Boolean(allowTwoToOneCare && activeShiftId)
  );
  const { data: pendingTwoToOneConfirmation } = useGetMyPendingConfirmation(
    Boolean(allowTwoToOneCare && activeShiftId)
  );
  const { mutate: toggleExt, isPending: isTogglingExt } =
    useToggleExternalTwoToOne();
  const isExtActive = Boolean(
    (extStatus as { externalTwoToOne?: boolean } | undefined)?.externalTwoToOne
  );
  const isInternalTwoToOne = Boolean(
    (extStatus as { internalTwoToOne?: boolean } | undefined)?.internalTwoToOne
  );
  const hasPendingTwoToOneConfirmation = Boolean(pendingTwoToOneConfirmation);
  const canToggleExternalTwoToOne =
    allowTwoToOneCare && !isInternalTwoToOne && !hasPendingTwoToOneConfirmation;
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isPersisting, setIsPersisting] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const logs = useMemo(() => {
    if (!activeShift || !activeShiftId) return [];
    return mergeShiftLogs(activeShift, activeShiftId);
  }, [activeShift, activeShiftId]);

  const pause = useMemo(() => derivePauseState(logs), [logs]);

  const shiftElapsed = getRunningShiftElapsedSeconds(
    activeShift?.startedAt ?? null,
    nowMs,
    pause
  );
  const breakElapsed = getOpenIntervalSeconds(
    pause.activeBreakStartedAt,
    nowMs
  );
  const lunchElapsed = getOpenIntervalSeconds(
    pause.activeLunchStartedAt,
    nowMs
  );
  const adminElapsed = getOpenIntervalSeconds(
    pause.activeAdminStartedAt,
    nowMs
  );
  const isAdminOnly = Boolean(activeShift?.isAdminOnly);
  const isAdminActive = isAdminOnly || Boolean(pause.activeAdminStartedAt);
  const hasOpenPause = Boolean(
    pause.activeLunchStartedAt || pause.activeBreakStartedAt
  );

  const persistLogs = useCallback(
    async (nextLogs: ReturnType<typeof mergeShiftLogs>) => {
      if (!activeShiftId) return;
      writeSessionShiftLogs(activeShiftId, nextLogs);
      const serialized = JSON.stringify(nextLogs);
      setIsPersisting(true);
      try {
        await updateFormOffline({
          id: activeShiftId,
          shiftLogs: serialized
        });
        queryClient.setQueryData(['get-local-visit', activeShiftId], (prev) => {
          const base =
            prev && typeof prev === 'object'
              ? (prev as Record<string, unknown>)
              : { id: activeShiftId };
          return { ...base, id: activeShiftId, shiftLogs: serialized };
        });
        await queryClient.invalidateQueries({ queryKey: ['local-visits'] });
      } catch {
        showToast(
          t('headerBar.persistFailed', {
            defaultValue: 'Could not save break/lunch. Please try again.'
          }),
          'ERROR'
        );
      } finally {
        setIsPersisting(false);
      }
    },
    [activeShiftId, t]
  );

  const shiftActionsLocked = isPersisting || isClockOutInProgress;

  const handleBreak = async () => {
    if (!activeShiftId || shiftActionsLocked) return;
    if (pause.activeLunchStartedAt) {
      showToast(
        t('newShift.messages.endLunchBeforeBreak', {
          defaultValue: 'End lunch before starting a break.'
        }),
        'ERROR'
      );
      return;
    }
    if (pause.activeBreakStartedAt) {
      await persistLogs(appendPauseLog(logs, SHIFT_LOG_STATE.BREAK_END));
      return;
    }
    await persistLogs(appendPauseLog(logs, SHIFT_LOG_STATE.BREAK_START));
  };

  const handleLunch = async () => {
    if (!activeShiftId || shiftActionsLocked) return;
    if (pause.activeLunchStartedAt) {
      await persistLogs(appendPauseLog(logs, SHIFT_LOG_STATE.LUNCH_END));
      return;
    }
    if (pause.activeBreakStartedAt) {
      showToast(t('newShift.messages.endBreakBeforeLunch'), 'ERROR');
      return;
    }
    await persistLogs(appendPauseLog(logs, SHIFT_LOG_STATE.LUNCH_START));
  };

  const handleAdminToggle = async () => {
    if (!activeShiftId || shiftActionsLocked || isAdminOnly) return;
    if (hasOpenPause) {
      showToast(
        t('headerBar.endPauseBeforeAdmin', {
          defaultValue: 'End lunch or break before switching Admin time.'
        }),
        'ERROR'
      );
      return;
    }
    if (pause.activeAdminStartedAt) {
      await persistLogs(appendPauseLog(logs, SHIFT_LOG_STATE.ADMIN_END));
      return;
    }
    await persistLogs(appendPauseLog(logs, SHIFT_LOG_STATE.ADMIN_START));
  };

  const handleClockOut = () => {
    if (!activeShiftId || isClockOutInProgress) return;
    requestClockOut(activeShiftId);
    navigate(
      `${ROUTES.DSP_CURRENT_SHIFT.path}?visitId=${encodeURIComponent(activeShiftId)}`
    );
  };

  if (!activeShift || !activeShiftId) {
    if (slot !== 'leading') return null;
    return (
      <div className="flex shrink-0 items-center gap-2">
        <Button
          type="button"
          variant="none"
          title={
            isLocationGating
              ? t('main.clockInLocating')
              : isShiftStatusLoading
                ? t('newShift.loadingShift', { defaultValue: 'Loading shift' })
                : t('myShift.clockIn')
          }
          isLoading={isClockInBusy}
          isDisabled={isClockInBusy}
          onClick={() => {
            if (isClockInBusy) return;
            void openCreateShift();
          }}
          className="h-8 rounded-md bg-dsp-cta px-3 text-xs font-semibold text-on-brand hover:bg-dsp-cta/90 sm:text-sm"
        />
      </div>
    );
  }

  if (slot === 'leading') {
    return canClockIntoAnotherClient ? (
      <Button
        type="button"
        variant="outline"
        title={t('currentShift.clockInAnotherClient', {
          defaultValue: 'Clock in to another client'
        })}
        isDisabled={isClockInBusy}
        onClick={() => void openCreateShift()}
        className="h-8 rounded-md px-3 text-xs font-semibold"
      />
    ) : null;
  }

  return (
    <div
      className={
        compact
          ? 'contents'
          : 'flex shrink-0 flex-nowrap items-center justify-end gap-1.5 sm:gap-2'
      }
    >
      <div
        data-header-scroll-item=""
        className="shrink-0 rounded-md border border-border bg-muted/40 px-2 py-1 text-[11px] font-semibold tabular-nums text-foreground sm:text-xs"
      >
        {pause.activeLunchStartedAt
          ? t('headerBar.paused', { defaultValue: 'Paused' })
          : t('headerBar.shift', { defaultValue: 'Shift' })}{' '}
        {formatElapsed(shiftElapsed)}
      </div>
      {pause.activeBreakStartedAt ? (
        <div
          data-header-scroll-item=""
          className="shrink-0 rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-semibold tabular-nums text-amber-900 sm:text-xs"
        >
          {t('headerBar.break', { defaultValue: 'Break' })}{' '}
          {formatElapsed(breakElapsed)}
        </div>
      ) : null}
      {pause.activeLunchStartedAt ? (
        <div
          data-header-scroll-item=""
          className="shrink-0 rounded-md border border-sky-300 bg-sky-50 px-2 py-1 text-[11px] font-semibold tabular-nums text-sky-900 sm:text-xs"
        >
          {t('headerBar.lunch', { defaultValue: 'Lunch' })}{' '}
          {formatElapsed(lunchElapsed)}
        </div>
      ) : null}
      {isAdminActive ? (
        <div
          data-header-scroll-item=""
          className="shrink-0 rounded-md border border-violet-300 bg-violet-50 px-2 py-1 text-[11px] font-semibold tabular-nums text-violet-900 sm:text-xs"
        >
          {t('headerBar.admin', { defaultValue: 'Admin' })}{' '}
          {formatElapsed(
            isAdminOnly
              ? shiftElapsed
              : adminElapsed + pause.completedAdminSeconds
          )}
        </div>
      ) : null}
      {isExtActive ? (
        <div
          data-header-scroll-item=""
          className="shrink-0 rounded-md border border-amber-400 bg-amber-100 px-2 py-1 text-[11px] font-semibold text-amber-950 sm:text-xs"
        >
          {t('headerBar.externalTwoToOneBadge', {
            defaultValue: '2:1 External'
          })}
        </div>
      ) : null}
      {canToggleExternalTwoToOne ? (
        <div data-header-scroll-item="" className="shrink-0">
          <Button
            type="button"
            variant="outline"
            title={
              isExtActive
                ? t('headerBar.endExternalTwoToOne', {
                    defaultValue: 'End External 2:1'
                  })
                : t('headerBar.startExternalTwoToOne', {
                    defaultValue: 'Start External 2:1'
                  })
            }
            isDisabled={shiftActionsLocked || isTogglingExt}
            isLoading={isTogglingExt}
            onClick={() => {
              if (!activeShiftId) return;
              toggleExt(
                { visitId: activeShiftId, on: !isExtActive },
                {
                  onSuccess: () => {
                    showToast(
                      isExtActive
                        ? t('headerBar.externalTwoToOneEnded', {
                            defaultValue: 'External 2:1 ended'
                          })
                        : t('headerBar.externalTwoToOneEnabled', {
                            defaultValue: 'External 2:1 started'
                          }),
                      'SUCCESS'
                    );
                  },
                  onError: (err: unknown) => {
                    const body = isAxiosError(err)
                      ? (err.response?.data as { message?: string } | undefined)
                      : undefined;
                    const msg =
                      (typeof body?.message === 'string' && body.message) ||
                      (err instanceof Error
                        ? err.message
                        : t('headerBar.externalTwoToOneFailed', {
                            defaultValue: 'Could not toggle External 2:1'
                          }));
                    showToast(msg, 'ERROR');
                  }
                }
              );
            }}
            className="h-8 rounded-md px-2 text-[11px] font-medium sm:px-3 sm:text-xs"
          />
        </div>
      ) : null}
      <Button
        data-header-scroll-item=""
        type="button"
        variant="outline"
        title={
          pause.activeBreakStartedAt
            ? t('headerBar.endBreak', { defaultValue: 'End Break' })
            : t('headerBar.startBreak', { defaultValue: 'Start Break' })
        }
        isDisabled={shiftActionsLocked || Boolean(pause.activeLunchStartedAt)}
        onClick={() => void handleBreak()}
        className="h-8 rounded-md px-2 text-[11px] font-medium sm:px-3 sm:text-xs"
      />
      <Button
        data-header-scroll-item=""
        type="button"
        variant="outline"
        title={
          pause.activeLunchStartedAt
            ? t('headerBar.endLunch', { defaultValue: 'End Lunch' })
            : t('headerBar.startLunch', { defaultValue: 'Start Lunch' })
        }
        isDisabled={shiftActionsLocked || Boolean(pause.activeBreakStartedAt)}
        onClick={() => void handleLunch()}
        className="h-8 rounded-md px-2 text-[11px] font-medium sm:px-3 sm:text-xs"
      />
      {isAdminOnly ? null : (
        <Button
          data-header-scroll-item=""
          type="button"
          variant="none"
          title={
            pause.activeAdminStartedAt
              ? t('headerBar.dsp', { defaultValue: 'DSP' })
              : t('headerBar.admin', { defaultValue: 'Admin' })
          }
          isDisabled={shiftActionsLocked || hasOpenPause}
          onClick={() => void handleAdminToggle()}
          className={
            pause.activeAdminStartedAt
              ? 'h-8 rounded-md border border-emerald-600 bg-emerald-600 px-2 text-[11px] font-semibold text-white hover:bg-emerald-700 sm:px-3 sm:text-xs'
              : 'h-8 rounded-md border border-violet-400 bg-violet-50 px-2 text-[11px] font-semibold text-violet-900 hover:bg-violet-100 sm:px-3 sm:text-xs dark:border-violet-500 dark:bg-violet-950/40 dark:text-violet-100 dark:hover:bg-violet-900/50'
          }
        />
      )}
      <Button
        data-header-scroll-item=""
        type="button"
        variant="none"
        title={t('headerBar.clockOut', { defaultValue: 'Clock out' })}
        isDisabled={isClockOutInProgress}
        onClick={handleClockOut}
        className="h-8 rounded-md bg-destructive px-2 text-[11px] font-semibold text-white hover:bg-destructive/90 sm:px-3 sm:text-xs"
      />
    </div>
  );
}
