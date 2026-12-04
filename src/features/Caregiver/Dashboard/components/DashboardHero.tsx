import { useMemo } from 'react';

import { useLocalVisits } from '@api/newShift';
import { ROUTES } from '@constant/routesPath';
import { resolveActiveRunningShift } from '@features/Caregiver/shared/activeShiftControls';
import { useDspShiftModal } from '@features/Caregiver/shared/DspShiftModalProvider';
import { useDspClockInBusy } from '@features/Caregiver/shared/useDspClockInBusy';
import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import Icon from '@lib/Common/Icon';
import { currentUser } from '@redux/ducks/user';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';

import {
  formatDate,
  formatWeekday,
  getCurrentDateISO
} from '@/helper/dateUtils';

import { resolveDspDashboardHeroBanner } from '../utils/dashboardHeroBanner';
import { dspDashboardTokens } from '../utils/dashboardTokens';

import type { MyShiftVisit } from '@features/Caregiver/MyShift/myShiftHubTypes';

type DashboardHeroProps = {
  /** When false, hides the yellow Clock In chip (Main moves Clock In below announcements). */
  showClockInChip?: boolean;
};

const HeroChip = ({
  icon,
  primary,
  secondary,
  compact = false,
  onClick,
  ariaLabel
}: {
  icon: 'calendaroutline';
  primary: string;
  secondary: string;
  compact?: boolean;
  onClick?: () => void;
  ariaLabel?: string;
}) => {
  const className = clsx(
    'flex items-center gap-2 rounded-lg bg-brand400 backdrop-blur-[2px]',
    compact
      ? 'w-fit max-w-full shrink-0 px-2 py-1.5'
      : 'min-w-[148px] gap-2.5 px-3.5 py-4.5 sm:min-w-[180px] sm:px-4 sm:py-3',
    onClick &&
      'cursor-pointer transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70'
  );

  const content = (
    <>
      <Icon
        name={icon}
        strokeWidth="2"
        className={clsx(
          'icon-wrapper shrink-0 text-white',
          compact ? 'h-4 w-4' : 'h-6 w-6'
        )}
      />
      <div className="min-w-0 text-left">
        <p
          className={clsx(
            'truncate font-semibold capitalize text-white',
            compact ? 'text-[11px] leading-tight' : 'text-md'
          )}
        >
          {primary}
        </p>
        <p
          className={clsx(
            'truncate text-white/90',
            compact ? 'text-[9px] leading-tight' : 'text-xs'
          )}
        >
          {secondary}
        </p>
      </div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel}
        className={className}
      >
        {content}
      </button>
    );
  }

  return <div className={className}>{content}</div>;
};

const DashboardHero = ({ showClockInChip = true }: DashboardHeroProps) => {
  const { t } = useTranslation(['dsp', 'common']);
  const navigate = useNavigate();
  const { isPhoneLayout } = useResponsiveLayout();
  const user = useSelector(currentUser);
  const { data: localVisitsResponse } = useLocalVisits();
  const visits = (
    Array.isArray(localVisitsResponse) ? localVisitsResponse : []
  ) as MyShiftVisit[];
  const { openCreateShift } = useDspShiftModal();
  const { isClockInBusy } = useDspClockInBusy();
  const isClockedIn = Boolean(resolveActiveRunningShift(visits));

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return t('dashboard.greetingMorning');
    if (hour < 17) return t('dashboard.greetingAfternoon');
    return t('dashboard.greetingEvening');
  }, [t]);

  const firstName = user?.firstName || t('dashboard.greetingFallback');
  const sessionToken = user?.token ?? undefined;
  const heroBannerSrc = useMemo(
    () => resolveDspDashboardHeroBanner(sessionToken),
    [sessionToken]
  );
  const todayDateKey = getCurrentDateISO();
  const dateLabel = formatDate(todayDateKey);
  const dayLabel = formatWeekday(todayDateKey);

  const openEventsCalendar = () => {
    navigate(ROUTES.DSP_EVENTS.path);
  };

  const chips = (
    <div
      className={clsx(
        'flex flex-wrap gap-2',
        !isPhoneLayout && 'hidden gap-3 lg:flex'
      )}
    >
      <HeroChip
        icon="calendaroutline"
        primary={dateLabel}
        secondary={dayLabel}
        compact={isPhoneLayout}
        onClick={openEventsCalendar}
        ariaLabel={t('dashboard.openEventsCalendar', {
          defaultValue: 'Open event calendar'
        })}
      />
      {showClockInChip && !isPhoneLayout && !isClockedIn ? (
        <button
          type="button"
          onClick={() => {
            if (isClockInBusy) return;
            void openCreateShift();
          }}
          disabled={isClockInBusy}
          className={clsx(
            'flex cursor-pointer items-center justify-center rounded-lg bg-dsp-shift-yellow font-semibold text-on-brand',
            'transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60',
            'min-w-[148px] px-3.5 py-4.5 text-md sm:min-w-[180px] sm:px-4 sm:py-3'
          )}
        >
          {isClockInBusy
            ? t('main.clockInLocating', { defaultValue: 'Locating…' })
            : t('myShift.clockIn', { defaultValue: 'Clock In' })}
        </button>
      ) : null}
    </div>
  );

  // Phone: height hugs content (no empty green band). Image stretches to that height.
  if (isPhoneLayout) {
    return (
      <div
        className={clsx(
          'relative grid w-full shrink-0 overflow-hidden bg-dsp-brand',
          dspDashboardTokens.heroRadius
        )}
      >
        <img
          src={heroBannerSrc}
          alt=""
          aria-hidden
          decoding="async"
          fetchPriority="high"
          className="col-start-1 row-start-1 h-full min-h-full w-full object-cover object-right"
        />
        <div
          aria-hidden
          className="col-start-1 row-start-1 w-[52%] bg-gradient-to-r from-dsp-brand from-25% via-dsp-brand/80 to-transparent"
        />
        <div className="col-start-1 row-start-1 flex max-w-[62%] flex-col gap-1.5 px-4 py-3">
          <h2 className="text-[20px] font-semibold leading-tight text-on-brand">
            {greeting} {firstName}!
          </h2>
          {chips}
        </div>
      </div>
    );
  }

  return (
    <div
      className={clsx(
        'relative aspect-[2260/480] w-full shrink-0 overflow-hidden bg-transparent',
        dspDashboardTokens.heroRadius
      )}
    >
      <img
        src={heroBannerSrc}
        alt=""
        aria-hidden
        decoding="async"
        fetchPriority="high"
        className="absolute inset-0 h-full w-full rounded-[15px] object-cover object-left"
      />
      <div className="relative z-[1] flex h-full flex-col justify-center px-5 sm:px-11">
        <div className="flex max-w-[min(100%,420px)] flex-col gap-5 sm:max-w-[min(50%,440px)] sm:gap-6">
          <div>
            <h2 className="text-xl font-semibold leading-tight text-on-brand sm:text-[32px]">
              {greeting} {firstName}!
            </h2>
          </div>
          {chips}
        </div>
      </div>
    </div>
  );
};

export default DashboardHero;
