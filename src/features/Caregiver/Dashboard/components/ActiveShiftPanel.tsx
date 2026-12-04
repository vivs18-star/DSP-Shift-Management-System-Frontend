import { useEffect, useMemo, useState } from 'react';

import { useLocalVisits } from '@api/newShift';
import { SHIFT_STATUS } from '@constant/index';
import { ROUTES } from '@constant/routesPath';
import { isShiftPastScheduledEnd } from '@features/Caregiver/NewShift/utils/mergeServerVisitIntoLocal';
import {
  derivePauseState,
  getRunningShiftElapsedSeconds,
  getShiftId,
  mergeShiftLogs
} from '@features/Caregiver/shared/activeShiftControls';
import { useDspShiftModal } from '@features/Caregiver/shared/DspShiftModalProvider';
import { useOfflineSync } from '@hooks/useOfflineFormSync';
import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import Icon from '@lib/Common/Icon';
import { ActiveShiftPanelSkeleton } from '@lib/Common/Skeleton';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { formatTime12Hour } from '@/helper/dateUtils';
import type { NewShiftSchemaType } from '@/types';

import {
  getVisitClientName,
  getVisitScheduledEnd,
  getVisitScheduledStart
} from '../utils/visitDisplay';

import DashboardCard from './DashboardCard';
import DspPrimaryButton from './DspPrimaryButton';

import type { MyShiftVisit } from '../../MyShift/myShiftHubTypes';

const isRunningShift = (shift: NewShiftSchemaType) =>
  Boolean(shift.startedAt) &&
  !shift.endedAt &&
  shift.status === SHIFT_STATUS.RUNNING;

const formatTime = (value?: string | null, locale?: string) => {
  if (!value) return '—';
  void locale;
  return formatTime12Hour(value);
};

const formatElapsedClock = (totalSeconds: number) => {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = String(Math.floor(safe / 3600)).padStart(2, '0');
  const m = String(Math.floor((safe % 3600) / 60)).padStart(2, '0');
  const s = String(safe % 60).padStart(2, '0');
  return `${h} : ${m} : ${s}`;
};

const ActiveShiftPanel = () => {
  const { t, i18n } = useTranslation(['dsp', 'common']);
  const navigate = useNavigate();
  const { openShift } = useDspShiftModal();
  const { isPhoneLayout } = useResponsiveLayout();
  const { isSyncing } = useOfflineSync();
  const { data: localVisitsResponse, isLoading } = useLocalVisits();
  const visits = (localVisitsResponse ?? []) as NewShiftSchemaType[];
  const [elapsed, setElapsed] = useState('00 : 00 : 00');
  const isContentLoading = isLoading || isSyncing;

  const runningShift = useMemo(
    () =>
      [...visits]
        .filter(isRunningShift)
        .sort(
          (a, b) =>
            new Date(b.startedAt!).getTime() - new Date(a.startedAt!).getTime()
        )[0],
    [visits]
  );
  const runningVisit = runningShift as MyShiftVisit | undefined;
  const runningShiftId = runningVisit ? getShiftId(runningVisit) : null;
  const pause = useMemo(
    () =>
      derivePauseState(
        runningVisit && runningShiftId
          ? mergeShiftLogs(runningVisit, runningShiftId)
          : []
      ),
    [runningVisit, runningShiftId]
  );

  useEffect(() => {
    if (!runningShift?.startedAt) return;
    const tick = () =>
      setElapsed(
        formatElapsedClock(
          getRunningShiftElapsedSeconds(
            runningShift.startedAt,
            Date.now(),
            pause
          )
        )
      );
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [runningShift?.startedAt, pause]);

  if (isContentLoading) {
    return (
      <DashboardCard
        padding={isPhoneLayout ? 'sm' : 'md'}
        className={clsx(
          isPhoneLayout ? 'min-h-[142px]' : 'h-full min-h-[245px]'
        )}
      >
        <ActiveShiftPanelSkeleton />
      </DashboardCard>
    );
  }

  if (!runningShift?.id) {
    return (
      <DashboardCard
        padding={isPhoneLayout ? 'sm' : 'md'}
        className={clsx(
          'flex flex-col justify-center',
          isPhoneLayout ? 'min-h-[142px]' : 'h-full min-h-[245px]'
        )}
      >
        <h3
          className={clsx(
            'text-foreground mb-2',
            isPhoneLayout ? 'text-base font-semibold' : 'text-xl font-medium'
          )}
        >
          {t('dashboard.activeShift.title')}
        </h3>
        <p className="text-sm text-muted-foreground">
          {t('dashboard.activeShift.noActiveShiftExtended')}
        </p>
        <DspPrimaryButton
          className={clsx(isPhoneLayout ? 'mt-4 h-10 text-sm' : 'mt-4')}
          variant="outline"
          onClick={() => navigate(ROUTES.HOME_VISIT.path)}
        >
          {t('dashboard.activeShift.viewMyShifts')}
        </DspPrimaryButton>
      </DashboardCard>
    );
  }

  const clientName = getVisitClientName(runningShift);
  const isOverdue = isShiftPastScheduledEnd(runningShift);

  return (
    <DashboardCard
      padding={isPhoneLayout ? 'sm' : 'md'}
      className={clsx(
        'flex flex-col',
        isPhoneLayout ? 'min-h-0' : 'h-auto lg:h-full lg:min-h-[245px]'
      )}
    >
      <div
        className={clsx(
          'flex items-center justify-between gap-1',
          isPhoneLayout ? 'mb-[16px]' : 'mb-6'
        )}
      >
        <h3
          className={clsx(
            '',
            isPhoneLayout
              ? 'text-[16px] font-semibold text-foreground dark:text-[#ffffff]'
              : 'text-xl font-medium'
          )}
        >
          {t('dashboard.activeShift.title')}
        </h3>
        <div className="inline-flex items-center gap-[6px]">
          <span
            className={`inline-flex items-center rounded px-2 py-0.5 text-[10px] font-medium ${isOverdue ? 'bg-dsp-shift-yellow-surface text-dsp-shift-yellow' : 'bg-peach-50 text-dsp-link'}`}
          >
            {isOverdue
              ? t('dashboard.activeShift.clockOutNeeded')
              : t('dashboard.activeShift.clockedIn')}
          </span>
        </div>
      </div>

      {isOverdue && (
        <div className="mb-4 rounded-lg border border-warning/40 bg-warning/10 px-3 py-1.5 text-xs text-grey500">
          {t('dashboard.activeShift.overdueBefore')}{' '}
          <span className="font-medium">
            {t('dashboard.activeShift.endTime')}
          </span>{' '}
          {t('dashboard.activeShift.overdueAfter')}
        </div>
      )}

      {clientName && (
        <p
          className={clsx(
            'text-sm text-muted-foreground hidden',
            isPhoneLayout ? 'mb-3' : 'mb-4'
          )}
        >
          {t('dashboard.activeShift.withClient', { clientName })}
        </p>
      )}

      <div className="flex flex-wrap">
        <div className="flex items-center gap-[4px] md:gap-[8px] relative mr-[14px] pr-[14px] before:content-[''] before:absolute before:top-0 before:right-0 before:h-full before:w-[1px] before:bg-base300 last:pr-0 last:mr-0 last:before:hidden md:mr-[20px] md:pr-[20px] dark:before:bg-base200">
          <Icon
            name="calendaroutline"
            strokeWidth="1"
            className="icon-wrapper size-[16px] stroke-grey500 md:size-[20px]"
          />
          <div className="">
            <p className="text-[8px] text-grey500 md:text-[10px]">
              {t('dashboard.activeShift.shiftTime')}
            </p>
            <p className="text-[10px] font-semibold text-grey500 md:text-[12px]">
              {formatTime(
                getVisitScheduledStart(runningShift) || runningShift.startedAt,
                i18n.language
              )}
              {' | '}
              {formatTime(getVisitScheduledEnd(runningShift), i18n.language)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-[4px] relative mr-[14px] pr-[14px] before:content-[''] before:absolute before:top-0 before:right-0 before:h-full before:w-[1px] before:bg-base300 last:pr-0 last:mr-0 last:before:hidden md:mr-[20px] md:pr-[20px] dark:before:bg-base200">
          <Icon
            name="clock"
            strokeWidth="1"
            className="icon-wrapper size-[16px] stroke-grey500 md:size-[20px]"
          />
          <div className="">
            <p className="text-[8px] text-grey500 md:text-[10px]">
              {t('dashboard.activeShift.startedAt')}
            </p>
            <p className="text-[10px] font-semibold text-grey500 md:text-[12px]">
              {formatTime(runningShift.startedAt, i18n.language)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-[4px] relative mr-[14px] pr-[14px] before:content-[''] before:absolute before:top-0 before:right-0 before:h-full before:w-[1px] before:bg-base300 last:pr-0 last:mr-0 last:before:hidden md:mr-[20px] md:pr-[20px] dark:before:bg-base200">
          <Icon
            name="clock"
            strokeWidth="1"
            className="icon-wrapper size-[16px] stroke-grey500 md:size-[20px]"
          />
          <div className="">
            <p className="text-[8px] text-grey500 md:text-[10px]">
              {t('dashboard.activeShift.elapsedTime')}
            </p>
            <p className="text-[10px] font-semibold text-grey500 md:text-[12px]">
              {elapsed}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-[10px] mt-[16px]">
        <button
          onClick={() => openShift(runningShift)}
          className="w-full h-[38px] px-[14px] text-[12px] text-grey500 font-medium border-[1px] border-mediumDarkBorder rounded-[6px] flex items-center justify-center text-brand200 md:h-[42px] dark:border-base200"
        >
          <span className="inline-block">
            {isPhoneLayout
              ? t('myShift.viewDetails')
              : t('dashboard.activeShift.viewShift')}
          </span>
        </button>
        <button
          onClick={() => openShift(runningShift)}
          className="w-full h-[38px] px-[14px] text-[12px] font-medium border-[1px] border-error600 rounded-[6px] flex items-center justify-center bg-error600 text-[#ffffff] md:h-[42px]"
        >
          <span className="inline-block">
            {isPhoneLayout
              ? t('dashboard.activeShift.checkOut')
              : t('myShift.clockOut')}
          </span>
          <Icon
            name="logout"
            strokeWidth="2"
            className="icon-wrapper size-[16px] ml-[5px] stroke-[#ffffff]"
          />
        </button>
      </div>
    </DashboardCard>
  );
};

export default ActiveShiftPanel;
