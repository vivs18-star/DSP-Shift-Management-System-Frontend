import { useEffect, useMemo, useState } from 'react';

import { useGetMyPendingConfirmation } from '@api/careSession';
import {
  useLocalStatistics,
  useLocalVisits,
  useUpdateVisit,
  useToggleExternalTwoToOne,
  useGetExternalTwoToOneStatus
} from '@api/newShift';
import { useGetPatientListOffline } from '@api/patient';
import { ROUTES } from '@constant/routesPath';
import { dspDashboardTokens } from '@features/Caregiver/Dashboard/utils/dashboardTokens';
import {
  derivePauseState,
  formatElapsed,
  getRunningShiftElapsedSeconds,
  mergeShiftLogs
} from '@features/Caregiver/shared/activeShiftControls';
import { useDspShiftModal } from '@features/Caregiver/shared/DspShiftModalProvider';
import { useOfflineSync } from '@hooks/useOfflineFormSync';
import Button from '@lib/Common/Button';
import Icon, { type IconNameType } from '@lib/Common/Icon';
import { MyShiftHubSkeleton } from '@lib/Common/Skeleton';
import { useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { deleteItem, updateFormOffline } from '@/db';
import { showToast } from '@/helper';
import {
  formatDate,
  formatTime12Hour,
  getCurrentDateISO
} from '@/helper/dateUtils';
import type { NewShiftSchemaType } from '@/types';

import DspBadge from '../Dashboard/components/DspBadge';

import {
  ClientAvatar,
  ClientInfoTile,
  DashboardCard
} from './components/MyShiftPrimitives';
import {
  buildClientSummaryMap,
  buildTodayTimeline,
  deriveAllTimeHours,
  deriveTodayStats,
  filterVisitsForLocalDay,
  findActiveShift,
  findCurrentClientSummary,
  findUpcomingClientSummary,
  findUpcomingVisit,
  formatPrimaryContactLine,
  formatServiceLabel,
  getShiftId,
  getVisitScheduleTimestamp,
  resolveClientSummaryFromVisit
} from './myShiftHubUtils';

import type {
  MyShiftClientSummary,
  MyShiftTimelineItem,
  MyShiftVisit
} from './myShiftHubTypes';
import type { TFunction } from 'i18next';

const shiftActionPanelShell =
  'flex h-[218px] w-full min-w-0 flex-[1.05] flex-col rounded-lg border border-border bg-muted/30 p-5 dark:bg-background/50';

function formatHoursAndMinutes(
  totalHours: number,
  t: TFunction<'dsp'>
): string {
  if (!Number.isFinite(totalHours) || totalHours <= 0) {
    return t('myShift.zeroHours');
  }
  const wholeHours = Math.floor(totalHours);
  const minutes = Math.round((totalHours - wholeHours) * 60);
  return t('myShift.hoursFormat', {
    hours: wholeHours,
    minutes: String(minutes).padStart(2, '0')
  });
}

function formatShiftTimeRange(
  shift: MyShiftVisit | undefined,
  t: TFunction<'dsp'>
): string {
  if (!shift) return t('myShift.notStarted');

  const startSource = shift.scheduledStartAt || shift.startedAt;
  if (!startSource) return t('myShift.notStarted');

  const start = formatTime12Hour(startSource);
  const endSource = shift.endedAt || shift.scheduledEndAt;
  const end = endSource ? formatTime12Hour(endSource) : null;
  return end ? `${start} | ${end}` : start;
}

function StatCard({
  icon,
  value,
  label,
  tone = 'shift',
  badge,
  badgeTrend = false
}: {
  icon: IconNameType;
  value: string;
  label: string;
  tone?: 'shift' | 'time' | 'client' | 'visits';
  badge?: string;
  badgeTrend?: boolean;
}) {
  const iconTileClass =
    tone === 'client'
      ? 'bg-[#F2F8FD] dark:bg-surface'
      : 'bg-peach-50 dark:bg-surface';

  const iconClass =
    tone === 'client'
      ? 'text-dsp-stat-blue stroke-dsp-stat-blue'
      : 'text-dsp-link stroke-dsp-link';

  return (
    <div className="flex flex-1 items-center gap-4 border border-mediumDarkBorder rounded-xl p-3.5 bg-white min-h-[90px] md:gap-2 lg:gap-4 dark:bg-transparent dark:border-base200">
      <div
        className={clsx(
          'flex shrink-0 items-center justify-center',
          dspDashboardTokens.iconTileStat,
          iconTileClass
        )}
      >
        <Icon
          name={icon}
          strokeWidth="1"
          className={clsx(
            'icon-wrapper',
            dspDashboardTokens.iconStat,
            iconClass
          )}
        />
      </div>
      <div className="flex min-w-0 flex-1 items-end justify-end gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <p
            className={`truncate text-[16px] font-semibold leading-none ${tone === 'client' ? 'text-grey500' : 'text-dsp-link'}`}
          >
            {value}
          </p>
          <p className="text-[12px] leading-none text-grey500">{label}</p>
        </div>
        {badge ? (
          <div
            className={clsx(
              'inline-flex items-center justify-center bg-peach-50 rounded-[3px] py-[2px] px-[4px] dark:bg-surface',
              badgeTrend && dspDashboardTokens.statTrendBadge
            )}
          >
            {badgeTrend ? (
              <Icon
                name="arrowup"
                className={`icon-wrapper size-[13px] relative top-[-1px] ml-[-1px] stroke-dsp-link`}
              />
            ) : null}
            <span className="text-[10px] leading-[9px] font-medium text-dsp-link">
              {badge}
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function CurrentClientPanel({
  client,
  serviceLabel
}: {
  client: MyShiftClientSummary | null;
  serviceLabel?: string;
}) {
  const { t } = useTranslation('dsp');

  if (!client) {
    return (
      <div className="flex min-h-[218px] flex-1 items-center justify-center rounded-lg border border-dashed border-border bg-muted/20 px-4 text-center text-sm text-muted-foreground">
        {t('myShift.noClientScheduled')}
      </div>
    );
  }

  return (
    <div className="flex w-full min-w-0 flex-1 flex-col justify-between gap-5">
      <div className="space-y-3">
        <p className="inline-flex items-center gap-1 text-sm font-semibold text-dsp-link">
          <span className="size-[8px] rounded-full bg-dsp-cta shrink-0 mr-1 inline-block" />
          {t('myShift.currentClient')}
        </p>
        <div className="flex items-start gap-3">
          <ClientAvatar client={client} size="lg" className="text-[40px]!" />
          <div className="min-w-0">
            <h2 className="truncate text-[24px] font-semibold text-base500 dark:text-[#ffffff]">
              {`${client.firstName} ${client.lastName}`.trim() ||
                t('myShift.clientFallback')}
            </h2>
            <p className="text-[20px] text-grey500">{serviceLabel}</p>
          </div>
        </div>
      </div>
      <div className="w-full grid grid-cols-2 gap-[10px]">
        <ClientInfoTile
          icon="mapPin"
          className="min-w-0 flex-1"
          muted
          lines={[client.address || t('myShift.addressUnavailable')]}
        />
        <ClientInfoTile
          icon="phone"
          className="min-w-0 flex-1"
          muted
          lines={[formatPrimaryContactLine(client, t)]}
        />
      </div>
    </div>
  );
}

function ShiftMetric({
  icon,
  label,
  value,
  valueClassName
}: {
  icon: IconNameType;
  label: string;
  value: string;
  valueClassName?: string;
}) {
  return (
    <div className="flex items-center gap-[4px] md:gap-[8px] relative mr-[14px] pr-[14px] before:content-[''] before:absolute before:top-0 before:right-0 before:h-full before:w-[1px] before:bg-base300 dark:before:bg-base200 last:pr-0 last:mr-0 last:before:hidden md:mr-[20px] md:pr-[20px] lg:mr-[15px] lg:pr-[15px]">
      <Icon
        name={icon}
        strokeWidth="1"
        className="icon-wrapper size-[16px] stroke-grey500 md:size-[20px]"
      />
      <div className="">
        <p className="text-[8px] text-grey500 md:text-[10px] lg:text-[12px]">
          {label}
        </p>
        <p
          className={clsx(
            'text-[10px] font-semibold text-grey500 md:text-[12px] lg:text-[14px]',
            valueClassName
          )}
        >
          {value}
        </p>
      </div>
    </div>
  );
}

function ShiftActionPanel({
  activeShift,
  timerNow,
  onOpenShift,
  onClockIn,
  allowTwoToOneCare
}: {
  activeShift?: MyShiftVisit;
  timerNow: number;
  onOpenShift: (shift: MyShiftVisit) => void;
  onClockIn: () => void;
  allowTwoToOneCare?: boolean;
}) {
  if (activeShift) {
    return (
      <ActiveShiftPanel
        activeShift={activeShift}
        timerNow={timerNow}
        onOpenShift={onOpenShift}
        allowTwoToOneCare={allowTwoToOneCare}
      />
    );
  }

  return <ClockInPanel onClockIn={onClockIn} />;
}

function ClockInPanel({ onClockIn }: { onClockIn: () => void }) {
  const { t } = useTranslation('dsp');

  return (
    <div className={shiftActionPanelShell}>
      <h3 className="shrink-0 text-lg font-semibold leading-7 text-foreground">
        {t('myShift.clockInToStart')}
      </h3>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-2 text-center">
        <p className="text-base font-semibold text-foreground">
          {t('myShift.shiftNotStarted')}
        </p>
        <p className="mt-2 max-w-[320px] text-sm leading-snug text-muted-foreground">
          {t('myShift.ensureCorrectLocation')}
        </p>
      </div>

      <Button
        type="button"
        variant="none"
        title={t('myShift.clockIn')}
        onClick={onClockIn}
        icon={<Icon name="nextarrow" className="icon-wrapper h-4 w-4" />}
        parentClassName="w-full shrink-0"
        className="h-12 w-full rounded-lg bg-dsp-cta px-4 text-base font-semibold text-on-brand hover:bg-dsp-cta/90"
      />
    </div>
  );
}

function ActiveShiftPanel({
  activeShift,
  timerNow,
  onOpenShift,
  allowTwoToOneCare
}: {
  activeShift: MyShiftVisit;
  timerNow: number;
  onOpenShift: (shift: MyShiftVisit) => void;
  allowTwoToOneCare?: boolean;
}) {
  const { t } = useTranslation('dsp');
  const shiftId = getShiftId(activeShift);
  const pause = useMemo(
    () => derivePauseState(shiftId ? mergeShiftLogs(activeShift, shiftId) : []),
    [activeShift, shiftId]
  );
  const elapsedLabel = activeShift.startedAt
    ? formatElapsed(
        getRunningShiftElapsedSeconds(activeShift.startedAt, timerNow, pause)
      )
    : '--';

  const visitId =
    typeof activeShift.id === 'string'
      ? activeShift.id
      : String(activeShift.id ?? '');
  const { data: extStatus } = useGetExternalTwoToOneStatus(
    visitId,
    !!allowTwoToOneCare && !!visitId
  );
  const { data: pendingTwoToOneConfirmation } = useGetMyPendingConfirmation(
    !!allowTwoToOneCare && !!visitId
  );
  const { mutate: toggleExt, isPending: isToggling } =
    useToggleExternalTwoToOne();

  const isExtActive =
    (extStatus as { externalTwoToOne?: boolean } | undefined)
      ?.externalTwoToOne ?? false;
  const isInternalTwoToOne =
    (extStatus as { internalTwoToOne?: boolean } | undefined)
      ?.internalTwoToOne ?? false;
  const canToggleExternalTwoToOne =
    !!allowTwoToOneCare && !isInternalTwoToOne && !pendingTwoToOneConfirmation;

  return (
    <div className="rounded-lg border border-mediumDarkBorder rounded-[12px] p-[14px] bg-white px-3 py-4.5 flex w-full flex-col gap-8 lg:h-full lg:p-[20px] dark:bg-base500 dark:border-transparent">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-lg font-semibold leading-7 text-grey500">
          {t('myShift.activeShift')}
        </h3>
        <div className="flex items-center gap-2">
          {isExtActive && (
            <DspBadge variant="warning">
              {t('myShift.externalTwoToOneBadge', {
                defaultValue: '2:1 External'
              })}
            </DspBadge>
          )}
          <DspBadge variant="success">{t('myShift.clockedIn')}</DspBadge>
        </div>
      </div>

      <div className="flex flex-wrap">
        <ShiftMetric
          icon="calendaroutline"
          label={t('myShift.shiftTime')}
          value={formatShiftTimeRange(activeShift, t)}
        />
        <ShiftMetric
          icon="clock"
          label={t('myShift.startedAt')}
          value={
            activeShift.startedAt
              ? formatTime12Hour(activeShift.startedAt)
              : '--'
          }
        />
        <ShiftMetric
          icon="clock"
          label={t('myShift.elapsedTime')}
          value={elapsedLabel}
          valueClassName="tabular-nums"
        />
      </div>

      <div className="mt-auto flex w-full flex-col gap-[10px]">
        {canToggleExternalTwoToOne && (
          <Button
            type="button"
            variant="none"
            title={
              isExtActive
                ? t('myShift.endExternalTwoToOne', {
                    defaultValue: 'End External 2:1'
                  })
                : t('myShift.startExternalTwoToOne', {
                    defaultValue: 'Start External 2:1'
                  })
            }
            onClick={() =>
              toggleExt(
                { visitId, on: !isExtActive },
                {
                  onSuccess: () => {
                    showToast(
                      isExtActive
                        ? t('myShift.externalTwoToOneEnded', {
                            defaultValue: 'External 2:1 ended'
                          })
                        : t('myShift.externalTwoToOneEnabled', {
                            defaultValue: 'External 2:1 enabled'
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
                        : t('myShift.externalTwoToOneFailed', {
                            defaultValue: 'Could not toggle External 2:1'
                          }));
                    showToast(msg, 'ERROR');
                  }
                }
              )
            }
            isDisabled={isToggling}
            parentClassName="w-full"
            className={clsx(
              'h-[40px] py-1! w-full rounded-lg border text-[12px]! font-medium! md:h-[44px] md:text-[14px]!',
              isExtActive
                ? 'border-warning600 bg-warning600 text-white'
                : 'border-primary bg-primary/10 text-primary'
            )}
          />
        )}
        <div className="flex w-full gap-[10px]">
          <Button
            type="button"
            variant="none"
            title={t('myShift.viewDetails')}
            onClick={() => onOpenShift(activeShift)}
            parentClassName="min-w-0 flex-1"
            className="h-[40px] py-1! w-full rounded-lg border border-mediumDarkBorder text-[12px]! font-medium! text-grey500 md:h-[44px] md:text-[14px]! dark:bg-base400! dark:border-base200!"
          />
          <Button
            type="button"
            variant="none"
            title={t('myShift.clockOut')}
            onClick={() => onOpenShift(activeShift)}
            isDisabled={!activeShift}
            icon={
              <Icon
                name="logout"
                strokeWidth="2"
                className="icon-wrapper stroke-[#ffffff] size-[14px] md:size-[16px]"
              />
            }
            parentClassName="min-w-0 flex-1"
            className="h-[40px] py-1! w-full rounded-lg border border-error600 text-[12px]! font-medium! bg-error600 text-[#ffffff] md:h-[44px] md:text-[14px]!"
          />
        </div>
      </div>
    </div>
  );
}

function TimelineDot({ status }: { status: MyShiftTimelineItem['status'] }) {
  if (status === 'completed') {
    return (
      <>
        <div className="flex size-[16px] p-[2px] items-center justify-center rounded-full bg-dsp-cta">
          <Icon
            name="check"
            strokeWidth="3"
            className="icon-wrapper size-full text-[#ffffff] stroke-[#ffffff] dark:stroke-foreground"
          />
        </div>
      </>
    );
  }

  if (status === 'in_progress') {
    return (
      <>
        <div className="size-[16px] border border-mediumDarkBorder bg-white rounded-full dark:bg-base500 dark:border-brand200"></div>
      </>
    );
  }

  return (
    <>
      <div className="size-[16px] border border-mediumDarkBorder bg-white rounded-full dark:bg-base500 dark:border-brand200"></div>
    </>
  );
}

function TimelineConnector({ isComplete }: { isComplete: boolean }) {
  return (
    <div
      className={clsx(
        'mt-1 w-px flex-1 min-h-[20px]',
        isComplete ? 'bg-dsp-link' : 'bg-border'
      )}
      aria-hidden
    />
  );
}

function TimelineIcon({ item }: { item: MyShiftTimelineItem }) {
  const iconName: IconNameType =
    item.kind === 'shift_start'
      ? 'logout'
      : item.kind === 'lunch_start' || item.kind === 'lunch_end'
        ? 'clock'
        : item.kind === 'break_start' || item.kind === 'break_end'
          ? 'circleplay'
          : 'logout';

  return (
    <div className="flex size-[20px] shrink-0 items-center justify-center stroke-dsp-link text-dsp-link dark:stroke-[#ffffff] dark:text-[#ffffff]">
      <Icon
        name={iconName}
        strokeWidth="2"
        className="icon-wrapper size-full"
      />
    </div>
  );
}

function timelineStatusLabel(
  status: MyShiftTimelineItem['status'],
  t: TFunction<'dsp'>
): string {
  if (status === 'completed') return t('myShift.timeline.completed');
  if (status === 'in_progress') return t('myShift.timeline.inProgress');
  if (status === 'skipped') return t('myShift.timeline.skipped');
  return t('myShift.timeline.upcoming');
}

function timelineStatusClass(status: MyShiftTimelineItem['status']): string {
  if (status === 'completed' || status === 'in_progress') {
    return 'text-dsp-link';
  }
  return 'text-muted-foreground dark:text-[#ffffff] dark:opacity-80';
}

function ScheduleTimeline({
  items,
  onViewFullSchedule,
  secClassName
}: {
  items: MyShiftTimelineItem[];
  onViewFullSchedule: () => void;
  secClassName?: string;
}) {
  const { t } = useTranslation('dsp');

  return (
    <section
      className={clsx(
        dspDashboardTokens.cardRadius,
        'border border-mediumDarkBorder rounded-[12px] bg-white p-4! dark:bg-base400 dark:border-base200',
        secClassName
      )}
    >
      <div className="mb-5">
        <h3 className="text-lg font-semibold leading-7 text-grey500">
          {t('myShift.title')}
        </h3>
        <p className="text-sm text-grey400">
          {formatDate(getCurrentDateISO())}
        </p>
      </div>

      <div className="h-auto lg:h-[calc(100%_-_118px)] overflow-y-auto">
        {items.length > 0 ? (
          <ul className="space-y-[10px]">
            {items.map((item, index) => {
              const isLast = index === items.length - 1;
              const connectorComplete =
                item.status === 'completed' || item.status === 'in_progress';

              return (
                <li
                  key={item.id}
                  className={`flex gap-3 relative pl-[24px] before:content-[''] before:absolute before:top-[calc(50%_-_2px)] before:left-[8px] before:w-[1px] before:h-[calc(100%_+_10px)] last:before:hidden ${item.status === 'completed' ? 'before:bg-dsp-cta' : 'before:bg-mediumDarkBorder dark:before:bg-brand200'}`}
                >
                  <div className="absolute top-[calc(50%_-_1px)] translate-y-[-50%] left-0 z-[3]">
                    <TimelineDot status={item.status} />
                    {!isLast ? (
                      <TimelineConnector isComplete={connectorComplete} />
                    ) : null}
                  </div>
                  <div className="shrink-0 text-xs font-semibold text-grey400 inline-flex items-center min-w-[44px] dark:text-[#ffffff]">
                    {item.timeLabel !== '—' ? item.timeLabel : ''}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex min-h-[54px] items-center gap-2 rounded-[12px] border border-mediumDarkBorder p-[10px] dark:border-base200">
                      <TimelineIcon item={item} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold leading-none text-base500 dark:text-[#ffffff]">
                          {item.label}
                        </p>
                        <p className="mt-1.5 truncate text-xs leading-none text-grey400 dark:text-[#ffffff]">
                          {item.subtitle}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p
                          className={clsx(
                            'text-xs font-semibold',
                            timelineStatusClass(item.status)
                          )}
                        >
                          {timelineStatusLabel(item.status, t)}
                        </p>
                        {item.status === 'completed' &&
                        item.timeLabel !== '—' ? (
                          <>
                            <p className="mt-1 text-[10px] leading-[10px] font-medium text-grey300 dark:text-[#ffffff] dark:opacity-80">
                              {t('myShift.timeline.completed')}
                            </p>
                            <p className="mt-1.5 text-[10px] leading-[10px] font-medium text-grey300 dark:text-[#ffffff] dark:opacity-80">
                              {item.timeLabel}
                            </p>
                          </>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="flex min-h-[120px] items-center justify-center rounded-lg border border-border bg-muted/30 px-4 py-8 text-center text-sm text-muted-foreground">
            {t('myShift.timelineEmpty')}
          </div>
        )}
      </div>

      <div className="mt-4">
        <Button
          type="button"
          variant="none"
          title={t('myShift.viewFullSchedule')}
          onClick={onViewFullSchedule}
          parentClassName="min-w-0 flex-1"
          className="h-[34px] w-full rounded-lg border border-border bg-card px-4 text-[12px]! font-medium! text-foreground hover:bg-card/80 dark:bg-base500"
        />
      </div>
    </section>
  );
}

export default function MyShift() {
  const { t } = useTranslation('dsp');
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { openCreateShift, openShift } = useDspShiftModal();
  const { synced, isOnline, isSyncing } = useOfflineSync();
  const { data: localVisitsResponse, refetch, isLoading } = useLocalVisits();
  const { data: localStatistics } = useLocalStatistics();
  const { data: offlineClients = [] } = useGetPatientListOffline();
  const { mutateAsync: updateVisit, isPending: isSavingShiftNotes } =
    useUpdateVisit();
  const [shiftNotes, setShiftNotes] = useState('');
  const [timerNow, setTimerNow] = useState(() => Date.now());

  const localVisits = (localVisitsResponse ?? []) as MyShiftVisit[];
  const clientsById = useMemo(
    () => buildClientSummaryMap(offlineClients),
    [offlineClients]
  );
  const activeShift = useMemo(
    () => findActiveShift(localVisits),
    [localVisits]
  );
  const activeShiftId = activeShift ? getShiftId(activeShift) : null;

  useEffect(() => {
    if (isOnline && synced) {
      refetch();
    } else if (!isOnline) {
      refetch();
    }
  }, [isOnline, refetch, synced]);

  useEffect(() => {
    if (!activeShift?.startedAt) return;
    const interval = window.setInterval(() => setTimerNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [activeShift?.startedAt]);

  useEffect(() => {
    setShiftNotes(activeShift?.notes ?? '');
  }, [activeShift?.id, activeShift?.notes]);

  useEffect(() => {
    if (searchParams.get('addShift') === '1') {
      openCreateShift();
      setSearchParams({}, { replace: true });
    }
  }, [openCreateShift, searchParams, setSearchParams]);

  const todayVisits = useMemo(
    () => filterVisitsForLocalDay(localVisits),
    [localVisits]
  );
  const todayStats = useMemo(
    () => deriveTodayStats(localVisits, localStatistics ?? undefined),
    [localStatistics, localVisits]
  );
  const allTimeHours = useMemo(
    () => deriveAllTimeHours(localVisits),
    [localVisits]
  );
  const completedTodayBadge =
    todayStats.scheduledToday > 0
      ? t('myShift.ofTotal', { count: todayStats.scheduledToday })
      : undefined;
  const currentClient = useMemo(
    () => findCurrentClientSummary(localVisits, clientsById),
    [clientsById, localVisits]
  );
  const upcomingVisit = useMemo(
    () => findUpcomingVisit(localVisits),
    [localVisits]
  );
  const upcomingClient = useMemo(
    () => findUpcomingClientSummary(localVisits, clientsById),
    [clientsById, localVisits]
  );
  const displayClient = useMemo(() => {
    if (currentClient) return currentClient;
    if (upcomingClient) return upcomingClient;
    if (upcomingVisit) {
      return resolveClientSummaryFromVisit(upcomingVisit, clientsById);
    }
    return null;
  }, [clientsById, currentClient, upcomingClient, upcomingVisit]);

  const activeClientAllowsTwoToOne = useMemo(() => {
    if (!activeShift) return false;
    const cid = activeShift.clientId;
    if (!cid) return false;
    const client = offlineClients.find((c) => c.id === cid);
    return client?.allowTwoToOneCare === true;
  }, [activeShift, offlineClients]);
  const displayVisit = activeShift ?? upcomingVisit;
  const displayServiceLabel = formatServiceLabel(displayVisit, t);
  const timelineItems = useMemo(
    () =>
      buildTodayTimeline({
        activeShift,
        todayVisits,
        now: new Date(timerNow)
      }),
    [activeShift, timerNow, todayVisits]
  );
  const isContentLoading =
    isLoading || isSyncing || (isOnline && !synced && localVisits.length === 0);

  const rejectedVisits = localVisits.filter(
    (visit) => visit.syncRejection?.reason || visit.syncWarning
  );

  const discardRejectedVisit = async (visit: MyShiftVisit) => {
    const key = visit.tempId ?? visit.id;
    if (key == null) return;
    await deleteItem(key);
    await queryClient.invalidateQueries({ queryKey: ['local-visits'] });
    await refetch();
  };

  const openShiftFromVisit = (visit: MyShiftVisit) => {
    openShift({
      id: visit.id,
      tempId: visit.tempId,
      status: visit.status,
      draft: Boolean(visit.draft),
      submittedAt: visit.submittedAt,
      endedAt: visit.endedAt
    });
  };

  const handleClockIn = () => {
    openCreateShift();
  };

  const viewCalendar = () => {
    navigate(ROUTES.DSP_FULL_SCHEDULE.path);
  };

  const viewFullSchedule = () => {
    navigate(ROUTES.DSP_SHIFT_LIST.path);
  };

  const saveShiftNotes = async () => {
    if (!activeShift) return;

    const notes = shiftNotes.slice(0, 500);

    try {
      if (isOnline && activeShiftId) {
        await updateVisit({
          id: activeShiftId,
          data: { notes }
        });
      }

      const savedLocally = await updateFormOffline({
        ...activeShift,
        notes
      } as NewShiftSchemaType);

      if (!savedLocally) {
        throw new Error('Failed to update local shift notes');
      }

      await queryClient.invalidateQueries({ queryKey: ['local-visits'] });
      await refetch();

      if (!isOnline) {
        showToast(t('myShift.notesSavedOffline'), 'SAVED_ON_DEVICE');
      } else {
        showToast(t('myShift.notesSaved'), 'SUCCESS');
      }
    } catch {
      showToast(t('myShift.notesSaveFailed'), 'ERROR');
    }
  };

  const hasUnsavedShiftNotes =
    Boolean(activeShift) && shiftNotes !== (activeShift?.notes ?? '');

  return (
    <div className="relative min-h-[320px]">
      {isContentLoading ? (
        <MyShiftHubSkeleton />
      ) : (
        <div className="w-full flex flex-col space-y-[10px] pb-[14px] lg:space-y-[20px]">
          {rejectedVisits.length > 0 ? (
            <DashboardCard className="order-0 border-red-200 bg-red-50 p-[12px]!">
              <h3 className="text-sm font-semibold text-red-700">
                {rejectedVisits.length === 1
                  ? '1 shift needs attention'
                  : `${rejectedVisits.length} shifts need attention`}
              </h3>
              <ul className="mt-2 space-y-2">
                {rejectedVisits.map((visit) => {
                  const reason =
                    visit.syncRejection?.reason || visit.syncWarning;
                  return (
                    <li
                      key={String(visit.tempId ?? visit.id)}
                      className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <p className="text-sm text-red-700">{reason}</p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className="text-sm font-medium text-grey500 underline"
                          onClick={() => openShiftFromVisit(visit)}
                        >
                          Fix and resubmit
                        </button>
                        <button
                          type="button"
                          className="text-sm font-medium text-red-700 underline"
                          onClick={() => void discardRejectedVisit(visit)}
                        >
                          Discard
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </DashboardCard>
          ) : null}
          <DashboardCard className="!p-0 border-transparent !bg-transparent order-3 mt-[10px] dark:border-transparent md:order-1 md:mt-0 md:!p-[20px] md:border-mediumDarkBorder md:!bg-white dark:md:border-base200! dark:md:bg-base400!">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-[18px] font-semibold leading-none text-grey500">
                  {t('myShift.title')}
                </h2>
                <p className="text-[12px] font-semibold leading-none text-grey500 mt-2">
                  {formatDate(getCurrentDateISO())}
                </p>
              </div>
              <button
                type="button"
                onClick={viewCalendar}
                className="border border-mediumDarkBorder rounded-[6px] text-grey500 py-1.25 px-2.5 font-semibold bg-white cursor-pointer dark:bg-base500 dark:border-transparent"
              >
                {t('myShift.viewCalendar')}
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-[10px] md:grid-cols-4 lg:gap-[20px]">
              <StatCard
                icon="calendaroutline"
                value={String(todayStats.scheduledToday)}
                label={t('myShift.totalShift')}
                tone="shift"
              />
              <StatCard
                icon="clock"
                value={formatHoursAndMinutes(allTimeHours, t)}
                label={t('myShift.allTime')}
                tone="time"
              />
              <StatCard
                icon="circlecheckmark"
                value={String(
                  new Set(
                    todayVisits.map((visit) => visit.clientId).filter(Boolean)
                  ).size
                )}
                label={t('myShift.client')}
                tone="client"
              />
              <StatCard
                icon="usersRound"
                value={String(todayStats.completedToday)}
                label={t('myShift.completedToday')}
                tone="visits"
                badge={completedTodayBadge}
              />
            </div>
          </DashboardCard>

          <DashboardCard
            className="order-1 p-[10px]! md:p-[20px]!"
            id="my-shift-active-section"
          >
            <div className="grid grid-cols-1 gap-[10px] lg:grid-cols-2 lg:gap-[20px]">
              <div className="">
                <CurrentClientPanel
                  client={displayClient}
                  serviceLabel={displayServiceLabel}
                />
              </div>
              <ShiftActionPanel
                activeShift={activeShift}
                timerNow={timerNow}
                onOpenShift={openShiftFromVisit}
                onClockIn={handleClockIn}
                allowTwoToOneCare={activeClientAllowsTwoToOne}
              />
            </div>
          </DashboardCard>
          <div className="grid grid-cols-1 order-3 lg:hidden">
            <ScheduleTimeline
              secClassName=""
              items={timelineItems}
              onViewFullSchedule={viewFullSchedule}
            />
            <div className="space-y-[10px] mt-[10px]">
              <DashboardCard className="">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-lg font-normal leading-7 text-grey500">
                    {t('myShift.upcomingClient')}{' '}
                    <span className="font-normal text-dsp-link">
                      ({upcomingClient ? 1 : 0})
                    </span>
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      upcomingVisit && openShiftFromVisit(upcomingVisit)
                    }
                    disabled={!upcomingVisit}
                    className="text-sm font-medium text-grey500 hover:underline"
                  >
                    {t('myShift.viewShift')}
                  </button>
                </div>

                {upcomingClient ? (
                  <div className="mt-3 space-y-4">
                    <div className="flex items-center gap-2">
                      <ClientAvatar
                        client={upcomingClient}
                        size="sm"
                        className="size-[40px]!"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-base500 lg:text-[14px]">
                          {`${upcomingClient.firstName} ${upcomingClient.lastName}`.trim()}
                        </p>
                        <div className="mt-1 flex items-center gap-1 truncate text-sm text-grey500 lg:text-[12px]">
                          <Icon
                            name="mapPin"
                            stroke="var(--grey500)"
                            className="icon-wrapper size-[14px] shrink-0 lg:size-[16px]"
                          />
                          <span className="truncate">
                            {upcomingClient.address ||
                              t('myShift.addressUnavailable')}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="w-full grid grid-cols-2 gap-[10px]">
                      <ClientInfoTile
                        icon="calendaroutline"
                        className="min-w-0 flex-1"
                        lines={
                          getVisitScheduleTimestamp(upcomingVisit)
                            ? [
                                formatDate(
                                  new Date(
                                    getVisitScheduleTimestamp(
                                      upcomingVisit
                                    ) as number
                                  ).toISOString()
                                ),
                                formatTime12Hour(
                                  new Date(
                                    getVisitScheduleTimestamp(
                                      upcomingVisit
                                    ) as number
                                  ).toISOString()
                                )
                              ]
                            : [t('myShift.notScheduled')]
                        }
                      />
                      <ClientInfoTile
                        icon="phone"
                        className="min-w-0 flex-1"
                        lines={[
                          t('myShift.primaryContactLabel'),
                          upcomingClient.primaryContactName?.trim() ||
                            t('myShift.notAvailable')
                        ]}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 flex min-h-[70px] items-center justify-center rounded-lg border border-border bg-muted/30 px-4 text-center text-sm text-muted-foreground">
                    {t('myShift.noClientForSection')}
                  </div>
                )}
              </DashboardCard>

              <DashboardCard className="">
                <h3 className="text-lg font-semibold leading-7 text-grey500 mb-2">
                  {t('myShift.shiftNotes')}
                </h3>
                <div className="textareaWrapper withCount">
                  <textarea
                    value={shiftNotes}
                    onChange={(event) =>
                      setShiftNotes(event.target.value.slice(0, 500))
                    }
                    disabled={!activeShift || isSavingShiftNotes}
                    maxLength={500}
                    placeholder={
                      activeShift
                        ? t('myShift.notesPlaceholderActive')
                        : t('myShift.notesPlaceholderInactive')
                    }
                    className="textareaRG"
                  />
                  <div className="textCount">{shiftNotes.length}/500</div>
                </div>
                <div className="mt-3 flex justify-end">
                  <Button
                    type="button"
                    variant="none"
                    title={
                      isSavingShiftNotes
                        ? t('myShift.savingNote')
                        : t('myShift.saveNote')
                    }
                    onClick={saveShiftNotes}
                    isDisabled={!hasUnsavedShiftNotes || isSavingShiftNotes}
                    className="h-[34px] w-[120px] rounded-lg bg-dsp-cta px-4 text-[12px]! font-medium! text-on-brand hover:bg-dsp-cta/90"
                  />
                </div>
              </DashboardCard>
            </div>
          </div>
          <div className="hidden order-6 lg:grid grid-cols-2 gap-[20px]">
            <ScheduleTimeline
              secClassName=""
              items={timelineItems}
              onViewFullSchedule={viewFullSchedule}
            />
            <div className="space-y-[20px]">
              <DashboardCard className="">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-lg font-normal leading-7 text-grey500">
                    {t('myShift.upcomingClient')}{' '}
                    <span className="font-normal text-dsp-link">
                      ({upcomingClient ? 1 : 0})
                    </span>
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      upcomingVisit && openShiftFromVisit(upcomingVisit)
                    }
                    disabled={!upcomingVisit}
                    className="text-sm font-medium text-grey500 cursor-pointer hover:underline"
                  >
                    {t('myShift.viewShift')}
                  </button>
                </div>

                {upcomingClient ? (
                  <div className="mt-3 space-y-4">
                    <div className="flex items-center gap-2">
                      <ClientAvatar
                        client={upcomingClient}
                        size="sm"
                        className="size-[40px]!"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-base500 lg:text-[14px]">
                          {`${upcomingClient.firstName} ${upcomingClient.lastName}`.trim()}
                        </p>
                        <div className="mt-1 flex items-center gap-1 truncate text-sm text-grey500 lg:text-[12px]">
                          <Icon
                            name="mapPin"
                            stroke="var(--grey500)"
                            className="icon-wrapper size-[14px] shrink-0 lg:size-[16px]"
                          />
                          <span className="truncate">
                            {upcomingClient.address ||
                              t('myShift.addressUnavailable')}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="w-full grid grid-cols-2 gap-[10px]">
                      <ClientInfoTile
                        icon="calendaroutline"
                        className="min-w-0 flex-1"
                        lines={
                          getVisitScheduleTimestamp(upcomingVisit)
                            ? [
                                formatDate(
                                  new Date(
                                    getVisitScheduleTimestamp(
                                      upcomingVisit
                                    ) as number
                                  ).toISOString()
                                ),
                                formatTime12Hour(
                                  new Date(
                                    getVisitScheduleTimestamp(
                                      upcomingVisit
                                    ) as number
                                  ).toISOString()
                                )
                              ]
                            : [t('myShift.notScheduled')]
                        }
                      />
                      <ClientInfoTile
                        icon="phone"
                        className="min-w-0 flex-1"
                        lines={[
                          t('myShift.primaryContactLabel'),
                          upcomingClient.primaryContactName?.trim() ||
                            t('myShift.notAvailable')
                        ]}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 flex min-h-[70px] items-center justify-center rounded-lg border border-border bg-muted/30 px-4 text-center text-sm text-muted-foreground">
                    {t('myShift.noClientForSection')}
                  </div>
                )}
              </DashboardCard>

              <DashboardCard className="">
                <h3 className="text-lg font-semibold leading-7 text-grey500 mb-2">
                  {t('myShift.shiftNotes')}
                </h3>
                <div className="textareaWrapper withCount">
                  <textarea
                    value={shiftNotes}
                    onChange={(event) =>
                      setShiftNotes(event.target.value.slice(0, 500))
                    }
                    disabled={!activeShift || isSavingShiftNotes}
                    maxLength={500}
                    placeholder={
                      activeShift
                        ? t('myShift.notesPlaceholderActive')
                        : t('myShift.notesPlaceholderInactive')
                    }
                    className="textareaRG"
                  />
                  <div className="textCount">{shiftNotes.length}/500</div>
                </div>
                <div className="mt-3 flex justify-end">
                  <Button
                    type="button"
                    variant="none"
                    title={
                      isSavingShiftNotes
                        ? t('myShift.savingNote')
                        : t('myShift.saveNote')
                    }
                    onClick={saveShiftNotes}
                    isDisabled={!hasUnsavedShiftNotes || isSavingShiftNotes}
                    className="h-[34px] w-[120px] rounded-lg bg-dsp-cta px-4 text-[12px]! font-medium! text-on-brand hover:bg-dsp-cta/90"
                  />
                </div>
              </DashboardCard>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
