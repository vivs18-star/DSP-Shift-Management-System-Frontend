import { useMemo } from 'react';

import { useGetClientQueue, useLocalVisits } from '@api/newShift';
import { ROUTES } from '@constant/routesPath';
import { useInfiniteActionItems } from '@features/admin/ActionCenter/api/hooks';
import Icon from '@lib/Common/Icon';
import { useAppSelector } from '@redux/hooks';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import type { MyChatsPageResponse } from '@/api/chat';
import { formatDate, formatTime12Hour } from '@/helper/dateUtils';
import { useInfiniteMyChats } from '@/hooks/useMyChats';

import { getNextUpcomingShift } from '../utils/clientShiftLookup';
import { dspDashboardTokens } from '../utils/dashboardTokens';
import {
  getVisitClientName,
  getVisitScheduledEnd,
  getVisitScheduledStart
} from '../utils/visitDisplay';

import DashboardCard from './DashboardCard';
import DspBadge from './DspBadge';

import type { PaginatedActionItems } from '@features/admin/ActionCenter/api/types';
import type { MyShiftVisit } from '@features/Caregiver/MyShift/myShiftHubTypes';
import type { InfiniteData } from '@tanstack/react-query';

type HandoverPerson = {
  initials: string;
  name: string;
  role: string;
  status?: string;
};

type QueueVisit = {
  visitId?: string;
  dspId?: string;
  dspName?: string;
  startedAt?: string;
  queuePosition?: number;
};

type QueuePayload = {
  queue?: QueueVisit[];
  activeVisits?: QueueVisit[];
  activeCount?: number;
  maxSlots?: number;
};

type QueueResponse = QueuePayload | { data?: QueuePayload };

const formatShiftWindow = (
  shift: MyShiftVisit,
  locale: string,
  upcomingShiftLabel: string
) => {
  const start = getVisitScheduledStart(shift);
  if (!start) return upcomingShiftLabel;
  const endRaw = getVisitScheduledEnd(shift);
  void locale;
  const day = formatDate(start);
  if (endRaw) {
    return `${day} ${formatTime12Hour(start)} - ${formatTime12Hour(endRaw)}`;
  }
  return `${day} ${formatTime12Hour(start)}`;
};

const formatShiftDuration = (
  shift: MyShiftVisit,
  t: (key: string, options?: { count: number }) => string
) => {
  const start = getVisitScheduledStart(shift);
  const end = getVisitScheduledEnd(shift);
  if (!start || !end) return null;
  const diffMs = new Date(end).getTime() - new Date(start).getTime();
  if (diffMs <= 0) return null;
  const hours = Math.round(diffMs / (1000 * 60 * 60));
  return t('dashboard.handover.hour', { count: hours });
};

const getInitials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toUpperCase();

const getQueuePayload = (response: QueueResponse | undefined): QueuePayload => {
  if (!response) return {};
  if ('data' in response && response.data) {
    return response.data;
  }
  const { queue, activeVisits, activeCount, maxSlots } =
    response as QueuePayload;
  return { queue, activeVisits, activeCount, maxSlots };
};

const queueVisitToPerson = (
  visit: QueueVisit | undefined,
  role: string,
  status?: string
): HandoverPerson | null => {
  const name = visit?.dspName?.trim();
  if (!name) return null;
  return {
    initials: getInitials(name),
    name,
    role,
    status
  };
};

const HandoverPersonCard = ({
  label,
  person,
  className
}: {
  label: string;
  person: HandoverPerson;
  className?: string;
}) => (
  <div className={clsx('min-w-0 flex-1', className)}>
    <div className="mb-2 flex min-h-[20px] items-center justify-between gap-2">
      <p className="text-md font-medium text-black">{label}</p>
      {person.status ? (
        <span className="inline-flex items-center rounded bg-[#FFF6E7] px-2 py-0.5 text-[10px] font-medium text-[#E8C125]">
          {person.status}
        </span>
      ) : null}
    </div>
    <div className="flex min-h-[72px] items-center gap-3 rounded-lg border border-dsp-link/20 bg-card/70 px-4 py-3 dark:border-dsp-link/20 dark:bg-background/40">
      <div className="flex size-[28px] shrink-0 items-center justify-center rounded-full bg-peach-50 text-base font-medium text-dsp-link">
        {person.initials}
      </div>
      <div className="min-w-0">
        <p className="truncate text-md font-semibold text-black">
          {person.name}
        </p>
        <p className="mt-0.5 text-[11px] text-grey500">{person.role}</p>
      </div>
    </div>
  </div>
);

const ShiftHandoverWidget = ({
  viewShiftsPath = ROUTES.HOME_VISIT.path
}: {
  /** Where "View My Shifts" navigates (Main uses All Shifts list). */
  viewShiftsPath?: string;
}) => {
  const { t, i18n } = useTranslation(['dsp', 'common']);
  const navigate = useNavigate();
  const user = useAppSelector((state) => state.user);
  const userId = user.id;
  const { data: visits = [] } = useLocalVisits();

  const upcomingShift = useMemo(() => getNextUpcomingShift(visits), [visits]);
  const clientId = upcomingShift?.clientId ?? '';
  const { data: queueResponse } = useGetClientQueue(clientId);

  const { data: actionPagesData } = useInfiniteActionItems(
    userId
      ? {
          dspId: userId,
          sortColumn: 'createdAt',
          sortOrder: 'desc'
        }
      : {},
    {
      enabled: Boolean(userId),
      pageSize: 1
    }
  );

  const { data: chatPagesData } = useInfiniteMyChats({
    enabled: Boolean(userId),
    pageSize: 1
  });

  const actionPages = actionPagesData as
    | InfiniteData<PaginatedActionItems>
    | undefined;
  const chatPages = chatPagesData as
    | InfiniteData<MyChatsPageResponse>
    | undefined;

  const clientName = upcomingShift ? getVisitClientName(upcomingShift) : null;
  const durationLabel = upcomingShift
    ? formatShiftDuration(upcomingShift, t)
    : null;
  const queuePayload = useMemo(
    () => getQueuePayload(queueResponse as QueueResponse | undefined),
    [queueResponse]
  );
  const queue = queuePayload.queue ?? [];
  const nextQueueVisits = queue.filter((visit) => visit.dspId !== userId);
  const currentUserName =
    `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim();
  const currentUserPerson: HandoverPerson | null = currentUserName
    ? {
        initials: getInitials(currentUserName),
        name: currentUserName,
        role: t('dashboard.handover.currentDsp')
      }
    : null;
  const nextDsp = queueVisitToPerson(
    nextQueueVisits[0],
    t('dashboard.handover.nextDsp')
  );
  const nextInQueue = queueVisitToPerson(
    nextQueueVisits[1],
    t('dashboard.handover.nextDsp'),
    t('dashboard.handover.standBy')
  );
  const hasHandoverFlow = Boolean(
    upcomingShift && currentUserPerson && nextDsp
  );
  const alertCount = actionPages?.pages?.[0]?.total ?? 0;
  const messageCount = chatPages?.pages?.[0]?.meta?.total ?? 0;

  const handoverNote =
    upcomingShift && nextDsp
      ? t('dashboard.handover.handoverNote', {
          name: nextDsp.name,
          time: getVisitScheduledEnd(upcomingShift)
            ? formatTime12Hour(getVisitScheduledEnd(upcomingShift) as string)
            : t('dashboard.handover.scheduledEndTime')
        })
      : null;

  return (
    <DashboardCard>
      <div className="mb-[16px] flex flex-wrap items-center justify-between gap-2 md:flex-nowrap">
        <div className="w-full flex min-w-0 items-center gap-3.5 sm:gap-4">
          <div
            className={clsx(
              dspDashboardTokens.widgetIconTile,
              dspDashboardTokens.widgetIconTileShiftHandover
            )}
          >
            <Icon
              strokeWidth="1"
              stroke="#FA990B"
              name="clock"
              className={clsx(
                dspDashboardTokens.widgetIconClock,
                dspDashboardTokens.widgetIconShiftHandoverColor
              )}
            />
          </div>
          <div>
            <div className="flex items-center">
              <h3 className="font-semibold text-grey500 mb-[3px] mr-[5px] text-[14px] leading-[18px] md:text-[16px] md:leading-[20px]">
                {t('dashboard.handover.upcomingTitle')}
              </h3>
              {hasHandoverFlow ? (
                <p className="font-normal text-grey500 mb-[3px] hidden md:inline-block text-[10px] md:text-[12px]">
                  {t('dashboard.handover.alertsCount', {
                    count: alertCount
                  })}{' '}
                  •{' '}
                  {t('dashboard.handover.messagesCount', {
                    count: messageCount
                  })}
                </p>
              ) : null}
            </div>
            <p className="text-[10px] text-grey500 md:text-[12px]">
              {t('dashboard.handover.reviewNextShift')}
            </p>
          </div>
        </div>
        <div className="w-full flex items-center justify-between shrink-0 pl-[38px] sm:pl-[56px] md:inline-flex md:pl-0 md:w-auto">
          <button
            type="button"
            onClick={() => navigate(viewShiftsPath)}
            className="text-[12px] font-semibold text-dsp-link hover:underline md:text-grey500 md:font-normal"
          >
            {t('dashboard.handover.viewMyShifts')}
          </button>
          {hasHandoverFlow ? (
            <p className="text-[12px] font-normal text-grey500 md:hidden">
              {t('dashboard.handover.alertsCount', { count: alertCount })} •{' '}
              {t('dashboard.handover.messagesCount', { count: messageCount })}
            </p>
          ) : null}
        </div>
      </div>

      {upcomingShift && currentUserPerson && nextDsp ? (
        <>
          <div className="mb-4 flex flex-wrap items-baseline gap-2">
            <p className="text-base font-semibold text-grey500 sm:text-lg">
              {formatShiftWindow(
                upcomingShift,
                i18n.language,
                t('dashboard.handover.upcomingShift')
              )}
            </p>
            {durationLabel ? (
              <span className="text-xs font-medium text-grey500">
                ({durationLabel})
              </span>
            ) : null}
          </div>

          <div className="rounded-[6px] p-[12px] border-[1px] border-mediumDarkBorder">
            {/* <div className="grid items-end gap-4 lg:grid-cols-[minmax(0,1fr)_44px_minmax(0,1fr)_minmax(0,1.45fr)]"> */}
            <div className="grid md:flex items-end gap-4 flex-wrap sm:flex-nowrap">
              <HandoverPersonCard
                label={t('dashboard.handover.you')}
                person={currentUserPerson}
              />

              <div className="hidden h-[72px] items-center justify-center lg:flex">
                <svg
                  aria-hidden
                  viewBox="0 0 44 12"
                  className="h-3 w-full text-foreground"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="1" y1="6" x2="40" y2="6" />
                  <polyline points="35,1 41,6 35,11" />
                </svg>
              </div>

              <HandoverPersonCard
                label={t('dashboard.handover.nextDsp')}
                person={nextDsp}
              />

              <div className="grid grid-cols-1 gap-[10px] xl:grid-cols-2 md:w-[50%] lg:w-[50%] xl:w-[380px] 2xl:w-[40%]">
                {nextInQueue ? (
                  <HandoverPersonCard
                    label={t('dashboard.handover.nextInQueue')}
                    person={nextInQueue}
                  />
                ) : (
                  <div className="min-w-0 flex-1">
                    <p className="mb-2 min-h-[20px] text-xs font-semibold text-foreground">
                      {t('dashboard.handover.nextInQueue')}
                    </p>
                    <div className="flex min-h-[72px] items-center rounded-lg border border-dashed border-border px-4 py-3 text-xs text-muted-foreground">
                      {t('dashboard.handover.noBackupInQueue')}
                    </div>
                  </div>
                )}
                <div className="flex min-h-[72px] items-center rounded-lg px-4 py-3 text-[12px] leading-[18px] text-brand300 border-[1px] border-mediumDarkBorder">
                  {nextInQueue
                    ? t('dashboard.handover.confirmedWithBackup', {
                        name: nextDsp.name,
                        backupName: nextInQueue.name
                      })
                    : t('dashboard.handover.confirmed', { name: nextDsp.name })}
                </div>
              </div>
            </div>

            {handoverNote ? (
              <div className="mt-4 flex items-center gap-2 rounded bg-dsp-stat-blue/15 px-3 py-2 text-xs text-dsp-stat-blue">
                <Icon
                  name="staroutline"
                  className="icon-wrapper h-4 w-4 shrink-0 stroke-dsp-stat-blue"
                />
                <p className="font-medium">{handoverNote}</p>
              </div>
            ) : null}
          </div>
        </>
      ) : upcomingShift ? (
        <>
          <div className="mb-4 flex flex-wrap items-baseline gap-2">
            <p className="text-base font-semibold text-foreground sm:text-lg">
              {formatShiftWindow(
                upcomingShift,
                i18n.language,
                t('dashboard.handover.upcomingShift')
              )}
            </p>
            {durationLabel ? (
              <span className="text-xs font-medium text-muted-foreground relative top-[-1px]">
                ({durationLabel})
              </span>
            ) : null}
            <DspBadge
              variant="info"
              className="ml-auto text-[10px] relative top-[-1px] sm:ml-0"
            >
              {t('dashboard.handover.upcoming')}
            </DspBadge>
          </div>
          <div className="rounded-lg border border-border bg-muted/25 p-4 dark:bg-base500">
            <p className="text-sm leading-relaxed text-foreground">
              {clientName
                ? t('dashboard.handover.nextShiftWithClient', { clientName })
                : t('dashboard.handover.nextShiftGeneric')}
            </p>
          </div>
        </>
      ) : (
        <>
          <div className="rounded-lg border border-dashed border-mediumDarkBorder bg-grey100 px-4 py-5 text-center dark:bg-base500 dark:border-base200">
            <p className="text-sm text-grey500">
              {t('dashboard.handover.noUpcomingShifts')}
            </p>
          </div>
        </>
      )}
    </DashboardCard>
  );
};

export default ShiftHandoverWidget;
