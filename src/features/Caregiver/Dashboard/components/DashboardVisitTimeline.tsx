import { useMemo } from 'react';

import { useLocalVisits } from '@api/newShift';
import { ROUTES } from '@constant/routesPath';
import { resolveShiftImagePath } from '@helper/shiftImage';
import { useOfflineSync } from '@hooks/useOfflineFormSync';
import Icon from '@lib/Common/Icon';
import Image from '@lib/Common/Image';
import { DashboardTimelineSkeleton } from '@lib/Common/Skeleton';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { formatTime12Hour } from '@/helper/dateUtils';

import {
  getTimelineVisitBadge,
  getVisitTimelineStatus,
  getTodayTimelineVisits,
  getVisitAddress
} from '../utils/clientShiftLookup';
import { dspDashboardTokens } from '../utils/dashboardTokens';
import {
  getVisitClientName,
  getVisitScheduledStart
} from '../utils/visitDisplay';

import DashboardBottomRowCard from './DashboardBottomRowCard';
import DspBadge from './DspBadge';

const TIMELINE_DOT: Record<'success' | 'warning' | 'neutral', string> = {
  success: 'bg-success border-success',
  warning: 'bg-warning border-warning',
  neutral: 'bg-muted-foreground/60 border-muted-foreground/60'
};

const footerLinkClass =
  'w-full cursor-pointer text-center text-sm text-dsp-link hover:underline inline-flex items-center justify-center gap-0.5';

const DashboardVisitTimeline = () => {
  const { t } = useTranslation(['dsp', 'common']);
  const navigate = useNavigate();
  const { isSyncing } = useOfflineSync();
  const { data: visits = [], isLoading } = useLocalVisits();

  const timelineVisits = useMemo(
    () => getTodayTimelineVisits(visits),
    [visits]
  );

  const isContentLoading = isLoading || isSyncing;

  return (
    <DashboardBottomRowCard
      header={
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-xl font-medium text-foreground">
            {t('dashboard.myShifts')}
          </h3>
          <button
            type="button"
            onClick={() => navigate(ROUTES.DSP_SHIFT_LIST.path)}
            className="cursor-pointer text-sm font-medium text-dsp-link hover:underline shrink-0"
          >
            {t('dashboard.viewFullSchedule')}
          </button>
        </div>
      }
      footer={
        <button
          type="button"
          onClick={() => navigate(ROUTES.DSP_SHIFT_LIST.path)}
          className={footerLinkClass}
        >
          {t('dashboard.viewAllVisits')}
          <Icon name="nextarrow" className="icon-wrapper w-3.5 h-3.5" />
        </button>
      }
    >
      {isContentLoading ? (
        <DashboardTimelineSkeleton count={4} />
      ) : timelineVisits.length > 0 ? (
        <div className="relative pl-2 h-full">
          <span
            className="absolute left-[11px] top-3 bottom-3 w-px bg-border"
            aria-hidden
          />
          <ul className="space-y-4">
            {timelineVisits.map((visit, index) => {
              const start = getVisitScheduledStart(visit);
              const name = getVisitClientName(visit);
              const nameParts = name.trim().split(/\s+/);
              const firstName = nameParts[0] ?? '';
              const lastName = nameParts.slice(1).join(' ');
              const badgeVariant = getTimelineVisitBadge(visit);
              const badgeLabel = t(
                `dashboard.timeline.${getVisitTimelineStatus(visit)}`
              );
              const address = getVisitAddress(visit);

              return (
                <li
                  key={String(visit.id ?? visit.tempId ?? index)}
                  className="relative flex gap-4"
                >
                  <div className="flex flex-col items-center shrink-0 w-6">
                    <span
                      className={`relative z-10 mt-1 h-3 w-3 rounded-full border-2 ${TIMELINE_DOT[badgeVariant]}`}
                    />
                  </div>
                  <div className="flex-1 min-w-0 pb-1">
                    <p className="text-xs font-medium text-muted-foreground mb-2">
                      {start ? formatTime12Hour(start) : '—'}
                    </p>
                    <div className="flex items-start gap-3">
                      <Image
                        imgPath={resolveShiftImagePath(visit.image)}
                        firstName={firstName}
                        lastName={lastName}
                        className={clsx(
                          'overflow-hidden rounded-full shrink-0',
                          dspDashboardTokens.avatarLg
                        )}
                        initialClassName={dspDashboardTokens.avatarInitialLg}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium text-foreground truncate">
                            {name || t('dashboard.unknownClient')}
                          </p>
                          <DspBadge
                            variant={badgeVariant}
                            className="text-[10px]"
                          >
                            {badgeLabel}
                          </DspBadge>
                        </div>
                        {address ? (
                          <div className="flex items-start gap-1 mt-0.5">
                            <Icon
                              name="location"
                              className={clsx(
                                'icon-wrapper text-muted-foreground shrink-0 mt-0.5',
                                dspDashboardTokens.mapPin
                              )}
                            />
                            <p className="text-xs text-muted-foreground line-clamp-2">
                              {address}
                            </p>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          {t('myShift.empty.noShiftsToday')}
        </p>
      )}
    </DashboardBottomRowCard>
  );
};

export default DashboardVisitTimeline;
