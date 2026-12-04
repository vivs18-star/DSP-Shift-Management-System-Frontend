import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  useGetClientQueue,
  useGetLocalVisitById,
  useUpdateVisit
} from '@api/newShift';
import { visitRepository } from '@api/repositories';
import { SHIFT_STATUS } from '@constant/index';
import { ROUTES } from '@constant/routesPath';
import { formatTime12Hour } from '@helper/dateUtils';
import { useSocketListener } from '@hooks/socket';
import Button from '@lib/Common/Button';
import { DashboardActionCardSkeleton } from '@lib/Common/Skeleton';
import { useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { Trans, useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';

import { saveFormOffline, updateFormOffline } from '@/db';
import { showToast } from '@/helper';
import { useShiftTracking } from '@/providers/ShiftTrackingProvider';
import type { NewShiftSchemaType } from '@/types';

type QueuedVisit = NewShiftSchemaType & {
  status?: string;
  queuePosition?: number;
  activatedAt?: string;
  patient?: { firstName?: string; lastName?: string };
};

const formatElapsed = (seconds: number): string => {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const secs = safeSeconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const getClientDisplayName = (
  visit?: QueuedVisit | null,
  fallback = 'Client'
): string => {
  if (!visit) return fallback;
  if (visit.clientName?.trim()) return visit.clientName.trim();
  const first = visit.patient?.firstName?.trim() || '';
  const last = visit.patient?.lastName?.trim() || '';
  const full = `${first} ${last}`.trim();
  return full || fallback;
};

type QueuedShiftProps = {
  presentation?: 'page' | 'modal';
  visitId?: string;
  onClose?: () => void;
  onActivated?: (shiftId: string) => void;
};

const QueuedShift = ({
  presentation = 'page',
  visitId: visitIdProp,
  onClose,
  onActivated
}: QueuedShiftProps = {}) => {
  const { t } = useTranslation('dsp');
  const { id: routeId } = useParams<{ id: string }>();
  const id = visitIdProp ?? routeId;
  const isModalPresentation = presentation === 'modal';
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { startShiftTracking } = useShiftTracking();
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isLeaving, setIsLeaving] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | undefined>(
    undefined
  );

  const { data: visitData, refetch: refetchVisit } = useGetLocalVisitById(
    id || '',
    Boolean(id)
  );
  const visit = visitData as QueuedVisit | null | undefined;

  const clientId = visit?.clientId || '';
  const { data: queueDataRaw } = useGetClientQueue(clientId);
  const { mutateAsync: updateVisit } = useUpdateVisit();

  type ClientQueuePayload = {
    queue?: Array<{ visitId: string; queuePosition?: number }>;
  };
  const queueData = queueDataRaw as ClientQueuePayload | undefined;

  const myQueueEntry = queueData?.queue?.find(
    (entry) => String(entry.visitId) === String(id)
  );
  const queuePosition =
    myQueueEntry?.queuePosition ?? visit?.queuePosition ?? 1;

  const startedAt = useMemo(
    () => (visit?.startedAt ? new Date(visit.startedAt) : null),
    [visit?.startedAt]
  );

  const clientName = getClientDisplayName(
    visit,
    t('queuedShift.clientFallback')
  );
  const clientInitial = clientName.charAt(0).toUpperCase() || 'C';

  const currentlyWithLabel = useMemo(() => {
    const activeVisits = (
      queueData as
        | {
            activeVisits?: { dspName?: string }[];
            activeCount?: number;
          }
        | undefined
    )?.activeVisits;
    const names =
      activeVisits
        ?.map((v) => v.dspName?.trim())
        .filter((name): name is string => Boolean(name)) ?? [];
    if (names.length === 1) {
      return t('queuedShift.currentlyWith', { name: names[0] });
    }
    if (names.length > 1) {
      return t('queuedShift.currentlyWithMultiple', {
        names: names.join(` ${t('queuedShift.and')} `)
      });
    }
    const activeCount = (queueData as { activeCount?: number } | undefined)
      ?.activeCount;
    if (activeCount && activeCount > 0) {
      return t('queuedShift.currentlyWithOther');
    }
    return null;
  }, [queueData, t]);

  useEffect(() => {
    if (!startedAt) return;
    const tick = () => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt.getTime()) / 1000));
    };
    tick();
    timerRef.current = setInterval(tick, 1000);
    return () => clearInterval(timerRef.current);
  }, [startedAt]);

  useEffect(() => {
    if (visit?.status === SHIFT_STATUS.RUNNING && visit?.activatedAt && id) {
      startShiftTracking(id);
      if (isModalPresentation) {
        onActivated?.(id);
        return;
      }
      navigate(
        ROUTES.ONGOING_SHIFT.navigatePath?.(id) ?? `/dsp/ongoing-shift/${id}`,
        {
          replace: true
        }
      );
    }
  }, [
    visit?.status,
    visit?.activatedAt,
    id,
    navigate,
    startShiftTracking,
    isModalPresentation,
    onActivated
  ]);

  const checkServerAndSync = useCallback(async () => {
    if (!id || !navigator.onLine) return;
    try {
      const response = await visitRepository.getById(id);
      // getById returns AxiosResponse; ResponseInterceptor wraps the visit in
      // { success, message, data }. Reading response.data alone treats the
      // envelope as the visit and never detects activation.
      const serverVisit = (response?.data as { data?: QueuedVisit } | undefined)
        ?.data;
      if (
        serverVisit?.status === SHIFT_STATUS.RUNNING &&
        serverVisit?.activatedAt
      ) {
        await saveFormOffline({
          ...serverVisit,
          id,
          synced: 1
        } as NewShiftSchemaType);
        void refetchVisit();
      }
    } catch {
      // Server unreachable — IndexedDB poll continues as fallback
    }
  }, [id, refetchVisit]);

  useSocketListener('notification', () => {
    void checkServerAndSync();
  });

  useEffect(() => {
    if (!id) return;

    const pollInterval = setInterval(() => {
      void refetchVisit();
      void checkServerAndSync();
    }, 10000);

    void checkServerAndSync();
    return () => clearInterval(pollInterval);
  }, [id, refetchVisit, checkServerAndSync]);

  const handleLeaveQueue = async () => {
    if (!id || isLeaving) return;
    setIsLeaving(true);
    try {
      const formData = new FormData();
      formData.append('status', SHIFT_STATUS.CANCELLED);

      if (navigator.onLine) {
        await updateVisit({ id, data: formData });
      }

      await updateFormOffline({
        id,
        status: SHIFT_STATUS.CANCELLED
      } as NewShiftSchemaType);

      queryClient.removeQueries({ queryKey: ['get-local-visit', id] });
      queryClient.invalidateQueries({ queryKey: ['local-visits'] });

      showToast(t('queuedShift.leftQueueSuccess'), 'SUCCESS');
      if (isModalPresentation) {
        onClose?.();
      } else {
        navigate(ROUTES.HOME_VISIT.path, { replace: true });
      }
    } catch {
      showToast(t('queuedShift.leftQueueFailed'), 'ERROR');
    } finally {
      setIsLeaving(false);
    }
  };

  if (!id) {
    if (isModalPresentation) {
      onClose?.();
    } else {
      navigate(ROUTES.HOME_VISIT.path, { replace: true });
    }
    return null;
  }

  if (!visit) {
    return (
      <div
        className={clsx(
          'flex min-h-[320px] items-center justify-center',
          isModalPresentation && 'px-5 py-5'
        )}
      >
        <DashboardActionCardSkeleton />
      </div>
    );
  }

  if (visit.status === SHIFT_STATUS.CANCELLED) {
    if (isModalPresentation) {
      onClose?.();
    } else {
      navigate(ROUTES.HOME_VISIT.path, { replace: true });
    }
    return null;
  }

  return (
    <div
      className={clsx(
        'flex flex-col gap-5',
        isModalPresentation
          ? 'min-h-0 flex-1 overflow-y-auto px-5 py-5 scrollbar-thin-v'
          : 'pb-6'
      )}
    >
      {/* Status banner */}
      <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 sm:px-5 sm:py-3.5 text-sm text-foreground flex items-center gap-3 dark:bg-amber-950/20 dark:border-amber-800">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-warm px-3 py-1 text-xs font-semibold text-white shrink-0">
          <span aria-hidden>⏳</span>
          {t('queuedShift.pending')}
        </span>
        <span className="text-muted-foreground">
          <Trans
            i18nKey="queuedShift.waitingToClockIn"
            ns="dsp"
            values={{ clientName }}
            components={{ strong: <strong className="text-foreground" /> }}
          />
        </span>
      </div>

      {/* Main content — two-column on desktop, stacked on mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left column — client info & queue position */}
        <div className="lg:col-span-1 flex flex-col gap-4">
          {/* Client card */}
          <div className="bg-card border border-border rounded-2xl p-5 sm:p-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-full bg-primary text-lg sm:text-xl font-semibold text-primary-foreground shrink-0">
                {clientInitial}
              </div>
              <div className="min-w-0">
                <h2 className="text-lg font-semibold text-foreground truncate">
                  {clientName}
                </h2>
                {currentlyWithLabel && (
                  <p className="text-sm text-muted-foreground truncate">
                    {currentlyWithLabel}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Queue position */}
          <div className="bg-card border-2 border-accent-warm rounded-2xl p-5 sm:p-6 text-center">
            <span className="text-xs uppercase tracking-widest text-muted-foreground font-semibold">
              {t('queuedShift.queuePosition')}
            </span>
            <div className="text-5xl sm:text-6xl font-bold text-primary mt-2">
              #{queuePosition}
            </div>
          </div>
        </div>

        {/* Right column — timer, info, action */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          {/* Timer card */}
          <div className="bg-card border border-border rounded-2xl p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-xs uppercase tracking-widest text-muted-foreground font-semibold">
                  {t('queuedShift.waitingSince')}
                </span>
                <span className="text-4xl sm:text-5xl font-semibold tabular-nums text-foreground">
                  {formatElapsed(elapsedSeconds)}
                </span>
                {startedAt && (
                  <span className="text-sm text-muted-foreground mt-1">
                    {t('queuedShift.startedAt', {
                      time: formatTime12Hour(startedAt.toISOString())
                    })}
                  </span>
                )}
              </div>
              <div className="hidden sm:flex items-center justify-center">
                <div className="relative flex h-24 w-24 items-center justify-center">
                  <svg
                    viewBox="0 0 100 100"
                    className="h-full w-full -rotate-90"
                  >
                    <circle
                      cx="50"
                      cy="50"
                      r="42"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="6"
                      className="text-border"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r="42"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="6"
                      strokeDasharray={2 * Math.PI * 42}
                      strokeDashoffset={
                        2 *
                        Math.PI *
                        42 *
                        (1 - Math.min(1, elapsedSeconds / 3600))
                      }
                      strokeLinecap="round"
                      className="text-accent-warm transition-[stroke-dashoffset] duration-1000 ease-linear"
                    />
                  </svg>
                  <span className="absolute text-xs font-semibold text-muted-foreground">
                    {Math.floor(elapsedSeconds / 60)}m
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Info banner */}
          <div className="rounded-xl bg-sky-50 border border-sky-200 px-4 py-3.5 sm:px-5 dark:bg-sky-950/30 dark:border-sky-800">
            <div className="flex items-start gap-3">
              <span className="text-sky-600 dark:text-sky-400 text-lg mt-0.5 shrink-0">
                ℹ
              </span>
              <div className="flex flex-col gap-1">
                <p className="text-sm font-medium text-sky-900 dark:text-sky-200">
                  {t('queuedShift.autoClockInTitle')}
                </p>
                <p className="text-sm text-sky-700 dark:text-sky-300">
                  {t('queuedShift.autoClockInDescription')}
                </p>
              </div>
            </div>
          </div>

          {/* Action */}
          <div
            className={clsx(
              'bg-card border border-border rounded-2xl p-5 sm:p-6',
              'flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4'
            )}
          >
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium text-foreground">
                {t('queuedShift.needToLeave')}
              </span>
              <span className="text-sm text-muted-foreground">
                {t('queuedShift.exitQueueHint')}
              </span>
            </div>
            <Button
              type="button"
              variant="outline"
              title={t('queuedShift.leaveQueue')}
              isLoading={isLeaving}
              isDisabled={isLeaving}
              onClick={() => void handleLeaveQueue()}
              className="w-full sm:w-auto rounded-10px border-destructive/40 font-medium! text-destructive hover:bg-destructive/5 px-6!"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default QueuedShift;
