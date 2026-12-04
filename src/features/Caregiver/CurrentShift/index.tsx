import { type ReactNode, useMemo, useState } from 'react';

import { useLocalVisits } from '@api/newShift';
import { SHIFT_STATUS } from '@constant/index';
import { ROUTES } from '@constant/routesPath';
import HomeVisits from '@features/Caregiver/HomeVisits';
import NewShift from '@features/Caregiver/NewShift';
import AddTimeEntryFlow from '@features/Caregiver/shared/AddTimeEntryFlow';
import { useDspClockInBusy } from '@features/Caregiver/shared/useDspClockInBusy';
import { useOfflineSync } from '@hooks/useOfflineFormSync';
import Button from '@lib/Common/Button';
import SectionErrorBoundary from '@lib/Common/ErrorBoundary/SectionErrorBoundary';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { handleLogout } from '@/features/Authentication/utils';

import { DashboardCard } from '../MyShift/components/MyShiftPrimitives';
import {
  isStaleRunningShift,
  resolveClientSummaryFromVisit
} from '../MyShift/myShiftHubUtils';

import {
  type CurrentShiftQaCrashTarget,
  getCurrentShiftQaCrashTarget,
  throwIfCurrentShiftQaCrash
} from './currentShiftQaCrash';
import {
  resolveActiveVisit,
  shouldShowActiveShiftLoading
} from './currentShiftUtils';
import StaleShiftModal from './StaleShiftModal';
import SyncStatusChip from './SyncStatusChip';

import type { MyShiftVisit } from '../MyShift/myShiftHubTypes';

/** Throws inside a section's boundary when the QA switch targets it (#1076). */
const QaCrashPoint = ({
  active,
  target,
  children
}: {
  active: CurrentShiftQaCrashTarget | null;
  target: CurrentShiftQaCrashTarget;
  children: ReactNode;
}) => {
  throwIfCurrentShiftQaCrash(active, target);
  return <>{children}</>;
};

/**
 * Current Shift: clocked-in DSPs get the live shift form; clocked-out DSPs
 * can start Add Time Entry here for a completed visit.
 */
const CurrentShift = () => {
  const { t } = useTranslation('dsp');
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isOnline, isSyncing, synced, reconciled, initialSyncSettled } =
    useOfflineSync();
  const { data: localVisitsResponse, isLoading } = useLocalVisits();
  const { isClockInBusy } = useDspClockInBusy();
  const [staleShiftDismissed, setStaleShiftDismissed] = useState(false);
  const qaCrash = getCurrentShiftQaCrashTarget(
    searchParams,
    import.meta.env.VITE_SENTRY_ENVIRONMENT
  );

  // The local store can hand back something other than an array (a stale
  // cache entry, a failed read); `.filter` on it used to crash the page (#1076).
  const visits = useMemo(
    () =>
      (Array.isArray(localVisitsResponse)
        ? localVisitsResponse.filter(
            (visit) => Boolean(visit) && typeof visit === 'object'
          )
        : []) as MyShiftVisit[],
    [localVisitsResponse]
  );
  const runningVisits = visits.filter(
    (visit) => visit.status === SHIFT_STATUS.RUNNING && !visit.endedAt
  );
  const requestedVisitId = searchParams.get('visitId');

  const activeVisit = useMemo(
    () => resolveActiveVisit(visits, requestedVisitId),
    [visits, requestedVisitId]
  );
  const isRunning = activeVisit?.status === SHIFT_STATUS.RUNNING;
  const activeVisitId = activeVisit
    ? String(activeVisit.id ?? activeVisit.tempId ?? '')
    : null;
  const showStaleModal =
    !staleShiftDismissed && !!activeVisit && isStaleRunningShift(activeVisit);

  const isResolvingActiveShift = shouldShowActiveShiftLoading({
    isLoading,
    isSyncing,
    isOnline,
    synced,
    isRunning,
    visitCount: visits.length,
    initialSyncSettled
  });

  // `?qaCurrentShiftCrash=page`: the route boundary inside the layout catches it.
  throwIfCurrentShiftQaCrash(qaCrash, 'page');

  if (
    (isOnline && !reconciled && !initialSyncSettled) ||
    isResolvingActiveShift
  ) {
    return (
      <DashboardCard>
        <p className="text-[13px] text-grey400">{t('currentShift.loading')}</p>
      </DashboardCard>
    );
  }

  if (!isRunning || !activeVisitId) {
    return (
      <div className="space-y-4">
        <DashboardCard className="flex flex-col items-start gap-3">
          <h1 className="text-[18px] font-semibold text-grey500">
            {t('currentShift.noActiveTitle')}
          </h1>
          <p className="text-[13px] text-grey400">
            {t('currentShift.noActiveSubtitle')}
          </p>
          <div className="flex w-full flex-col gap-3 sm:flex-row sm:flex-wrap">
            <SectionErrorBoundary section="add-time-entry" fallback={null}>
              <AddTimeEntryFlow disabled={isClockInBusy} />
            </SectionErrorBoundary>
            <Button
              type="button"
              variant="outline"
              title={t('currentShift.backToMain')}
              onClick={() => navigate(ROUTES.DSP_MAIN.path)}
              className="h-10 rounded-lg px-5 text-sm font-semibold"
            />
          </div>
        </DashboardCard>

        <SectionErrorBoundary
          section="shift-list"
          fallback={
            <DashboardCard>
              <p
                role="alert"
                data-testid="current-shift-list-error"
                className="text-[13px] text-grey400"
              >
                {t('currentShift.listLoadError', {
                  defaultValue:
                    'Your shifts could not be shown right now. Reload the page to try again.'
                })}
              </p>
            </DashboardCard>
          }
        >
          <QaCrashPoint active={qaCrash} target="list">
            <HomeVisits presentation="embedded" />
          </QaCrashPoint>
        </SectionErrorBoundary>
      </div>
    );
  }

  return (
    <>
      <StaleShiftModal
        isOpen={showStaleModal}
        shiftStartedAt={activeVisit?.startedAt || new Date().toISOString()}
        onDismiss={() => setStaleShiftDismissed(true)}
        onLogout={() => void handleLogout()}
      />
      {runningVisits.length > 1 && (
        <DashboardCard>
          <p className="mb-3 text-sm font-semibold">
            {t('currentShift.selectClient', {
              defaultValue: 'Open client shifts'
            })}
          </p>
          <div
            className="flex flex-wrap gap-2"
            aria-label={t('currentShift.selectClient', {
              defaultValue: 'Open client shifts'
            })}
          >
            {runningVisits.map((visit) => {
              const id = String(visit.id ?? visit.tempId ?? '');
              const client = resolveClientSummaryFromVisit(visit);
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={id === activeVisitId}
                  onClick={() => {
                    setStaleShiftDismissed(false);
                    setSearchParams({ visitId: id });
                  }}
                  className={`rounded-lg border px-4 py-2 text-sm font-semibold ${id === activeVisitId ? 'border-primary bg-primary text-white' : 'border-border bg-card text-foreground'}`}
                >
                  {client
                    ? `${client.firstName} ${client.lastName}`.trim()
                    : visit.clientId}
                </button>
              );
            })}
          </div>
        </DashboardCard>
      )}
      <div className="relative">
        <div className="absolute right-0 top-0 z-10 p-2">
          <SyncStatusChip />
        </div>
        <SectionErrorBoundary
          key={activeVisitId}
          section="shift-form"
          fallback={
            <DashboardCard>
              <p
                role="alert"
                data-testid="current-shift-form-error"
                className="text-[13px] text-grey400"
              >
                {t('currentShift.formLoadError', {
                  defaultValue:
                    'This shift could not be shown right now. Reload the page to try again.'
                })}
              </p>
            </DashboardCard>
          }
        >
          <QaCrashPoint active={qaCrash} target="form">
            <NewShift
              key={activeVisitId}
              presentation="page"
              visitId={activeVisitId}
              isOngoingContext
            />
          </QaCrashPoint>
        </SectionErrorBoundary>
      </div>
    </>
  );
};

export default CurrentShift;
