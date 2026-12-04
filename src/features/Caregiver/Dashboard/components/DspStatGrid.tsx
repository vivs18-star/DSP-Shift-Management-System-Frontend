import { useMemo, useState } from 'react';

import { ROUTES } from '@constant/routesPath';
import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import Icon, { type IconNameType } from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { dspDashboardTokens } from '../utils/dashboardTokens';
import {
  SHIFT_LIST_FILTER_PARAM,
  type ShiftListFilter
} from '../utils/shiftStatFilters';

type DspStatGridProps = {
  visitsToday: number;
  visitsThisWeek: number;
  visitsCompleted: number;
};

type StatItem = {
  id: string;
  label: string;
  value: string | number;
  subtitle: string;
  icon: IconNameType;
  iconTileClass: string;
  iconClass: string;
  trend?: string;
  trendUp?: boolean;
  valueClass?: string;
  filter?: ShiftListFilter;
  opensComingSoon?: boolean;
};

type StatTileProps = StatItem & {
  compact?: boolean;
  onNavigateFilter: (filter: ShiftListFilter) => void;
  onOpenComingSoon: () => void;
};

const StatTile = ({
  label,
  value,
  subtitle,
  icon,
  iconTileClass,
  iconClass,
  trend,
  trendUp = true,
  valueClass,
  filter,
  opensComingSoon,
  compact,
  onNavigateFilter,
  onOpenComingSoon
}: StatTileProps) => (
  <button
    type="button"
    onClick={() => {
      if (opensComingSoon) {
        onOpenComingSoon();
        return;
      }
      if (filter) onNavigateFilter(filter);
    }}
    className={clsx(
      'flex w-full cursor-pointer items-center rounded-[6px] border border-mediumDarkBorder text-left bg-white dark:bg-base400 dark:border-base200',
      'transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-dsp-cta/45 hover:shadow-[0_8px_18px_-8px_rgba(196,92,58,0.4)]',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
      'motion-reduce:transition-none motion-reduce:hover:translate-y-0',
      compact ? dspDashboardTokens.statTilePhone : 'min-h-[112px] gap-3 p-4'
    )}
  >
    <div
      className={clsx(
        'flex shrink-0 items-center justify-center',
        compact
          ? dspDashboardTokens.iconTileStatPhone
          : dspDashboardTokens.iconTileStat,
        iconTileClass
      )}
    >
      <Icon
        name={icon}
        strokeWidth="1"
        className={clsx(
          'icon-wrapper',
          compact
            ? dspDashboardTokens.iconStatPhone
            : dspDashboardTokens.iconStat,
          iconClass
        )}
      />
    </div>
    <div className="min-w-0 flex-1">
      <p
        // className={clsx(
        //   'text-grey500',
        //   compact ? 'text-[12px] font-semibold text-grey500' : 'text-sm'
        // )}
        className="text-[12px] font-semibold text-grey500"
      >
        {label}
      </p>
      <div className="mt-1.75">
        <p
          className={clsx(
            valueClass ??
              (compact
                ? 'text-[18px] font-medium leading-none text-dsp-link'
                : 'text-[18px] font-medium leading-none text-dsp-link')
          )}
        >
          {value}
        </p>
      </div>
      <div
        className={clsx(
          'flex items-center justify-between gap-2',
          compact ? 'mt-1.75' : 'mt-2'
        )}
      >
        <p
          // className={clsx(
          //   'text-grey500',
          //   compact ? 'text-[10px] font-normal' : 'text-xs'
          // )}
          className="text-grey500 text-[10px] font-normal"
        >
          {subtitle}
        </p>
        {trend && (
          <div className="inline-flex items-center justify-center bg-peach-50 rounded-[3px] py-[2px] px-[4px] dark:bg-brand500">
            <Icon
              name="arrowup"
              className={`icon-wrapper size-[13px] relative top-[-1px] ml-[-1px] stroke-dsp-link ${trendUp ? '' : 'rotate-180'}`}
            />
            <span className="text-[9px] leading-[9px] font-medium text-dsp-link">
              {trend}
            </span>
          </div>
        )}
      </div>
    </div>
  </button>
);

const DspStatGrid = ({
  visitsToday,
  visitsThisWeek,
  visitsCompleted
}: DspStatGridProps) => {
  const { t } = useTranslation(['dsp', 'common']);
  const navigate = useNavigate();
  const { isPhoneLayout } = useResponsiveLayout();
  const [isRatingModalOpen, setIsRatingModalOpen] = useState(false);

  const navigateWithFilter = (filter: ShiftListFilter) => {
    navigate(
      `${ROUTES.DSP_SHIFT_LIST.path}?${SHIFT_LIST_FILTER_PARAM}=${filter}`
    );
  };

  const stats: StatItem[] = useMemo(
    () => [
      {
        id: 'todays-visits',
        label: t('dashboard.stats.todaysVisits'),
        value: visitsToday,
        subtitle: t('dashboard.stats.visits'),
        icon: 'calendaroutline',
        iconTileClass: dspDashboardTokens.statIconTileGreen,
        iconClass: dspDashboardTokens.statIconGreen,
        filter: 'today'
      },
      {
        id: 'completed',
        label: t('dashboard.stats.completed'),
        value: visitsCompleted,
        subtitle: t('dashboard.stats.thisMonth'),
        icon: 'chartline',
        iconTileClass: dspDashboardTokens.statIconTileGreen,
        iconClass: dspDashboardTokens.statIconGreen,
        filter: 'completed-month'
      },
      {
        id: 'this-week',
        label: t('dashboard.stats.thisWeek'),
        value: visitsThisWeek,
        subtitle: t('dashboard.stats.visits'),
        icon: 'circlecheckmark',
        iconTileClass: dspDashboardTokens.statIconTileBlue,
        iconClass: dspDashboardTokens.statIconBlue,
        filter: 'this-week'
      },
      {
        id: 'client-rating',
        label: t('dashboard.stats.clientRating'),
        value: '—',
        subtitle: t('dashboard.stats.outOf5'),
        icon: 'staroutline',
        iconTileClass: dspDashboardTokens.statIconTileWarm,
        iconClass: dspDashboardTokens.statIconWarm,
        opensComingSoon: true
      }
    ],
    [t, visitsToday, visitsCompleted, visitsThisWeek]
  );

  return (
    <>
      <div
        className={clsx(
          'grid',
          isPhoneLayout
            ? 'grid-cols-2 gap-2.5'
            : 'grid-cols-1 gap-4 sm:grid-cols-2'
        )}
      >
        {stats.map((stat) => (
          <StatTile
            key={stat.id}
            {...stat}
            compact={isPhoneLayout}
            onNavigateFilter={navigateWithFilter}
            onOpenComingSoon={() => setIsRatingModalOpen(true)}
          />
        ))}
      </div>

      <Modal
        isOpen={isRatingModalOpen}
        onClose={() => setIsRatingModalOpen(false)}
        title={t('dashboard.stats.clientRating')}
        className="w-[400px] max-w-full"
        parentTitleInnerClassName="flex items-center justify-between"
        footer={
          <button
            type="button"
            onClick={() => setIsRatingModalOpen(false)}
            className="h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] text-grey500 font-medium border-[1px] border-mediumDarkBorder rounded-[6px] flex items-center justify-center text-brand200 md:h-[42px] w-auto dark:border-base200"
          >
            <span className="inline-block">{t('common:buttons.close')}</span>
          </button>
        }
      >
        <div className="py-[20px] sm:py-[40px]">
          <p className="text-[14px] text-grey500 w-[300px] max-w-full mx-auto">
            {t('dashboard.stats.ratingComingSoon')}
          </p>
        </div>
      </Modal>
    </>
  );
};

export default DspStatGrid;
