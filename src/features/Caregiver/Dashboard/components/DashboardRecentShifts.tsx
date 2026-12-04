import { useMemo } from 'react';

import { useLocalVisits } from '@api/newShift';
import { useDspShiftModal } from '@features/Caregiver/shared/DspShiftModalProvider';
import { resolveShiftImagePath } from '@helper/shiftImage';
import { sortShiftsForDisplay } from '@helper/sortShifts';
import { useOfflineSync } from '@hooks/useOfflineFormSync';
import Image from '@lib/Common/Image';
import { DashboardListSkeleton } from '@lib/Common/Skeleton';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { formatDateTime12Hour, formatTime12Hour } from '@/helper/dateUtils';
import type { NewShiftSchemaType } from '@/types';

import { dspDashboardTokens } from '../utils/dashboardTokens';
import {
  getVisitClientName,
  getVisitScheduledStart
} from '../utils/visitDisplay';

const DEFAULT_SHIFT_LIMIT = 4;

const getShiftBadgeKey = (shift: NewShiftSchemaType) => {
  if (shift.draft) return 'draft' as const;
  if (shift.startedAt && !shift.endedAt) return 'inProgress' as const;
  return 'scheduled' as const;
};

const DashboardRecentShifts = ({
  limit = DEFAULT_SHIFT_LIMIT
}: {
  limit?: number;
}) => {
  const { t } = useTranslation(['dsp', 'common']);
  const { openShift } = useDspShiftModal();
  const { isSyncing } = useOfflineSync();
  const { data: localVisitsResponse, isLoading } = useLocalVisits();
  const visits = (localVisitsResponse ?? []) as NewShiftSchemaType[];

  const recentShifts = useMemo(
    () => sortShiftsForDisplay(visits).slice(0, limit),
    [limit, visits]
  );

  const isContentLoading = isLoading || isSyncing;

  return (
    <>
      <div className="relative">
        {isContentLoading ? (
          <DashboardListSkeleton count={limit} />
        ) : recentShifts.length > 0 ? (
          <div>
            {recentShifts.map((shift, index) => {
              const badgeKey = getShiftBadgeKey(shift);
              const start = getVisitScheduledStart(shift);
              const name = getVisitClientName(shift);
              const nameParts = name.trim().split(/\s+/);
              const firstName = nameParts[0] ?? '';
              const lastName = nameParts.slice(1).join(' ');

              return (
                <button
                  key={String(shift.id ?? shift.tempId ?? index)}
                  type="button"
                  onClick={() => openShift(shift)}
                  className="w-full flex items-center border-b border-mediumDarkBorder mb-[15px] pb-[15px] last:border-b-0 last:mb-0 last:pb-0 dark:border-border"
                >
                  <Image
                    imgPath={resolveShiftImagePath(shift.image)}
                    firstName={firstName}
                    lastName={lastName}
                    className={clsx(
                      'overflow-hidden rounded-full shrink-0',
                      dspDashboardTokens.avatarLg
                    )}
                    initialClassName={dspDashboardTokens.avatarInitialLg}
                  />
                  <div className="min-w-0 flex-1 text-left pl-[14px]">
                    <p className="text-[16px] font-medium text-foreground truncate dark:text-[#ffffff]">
                      {name || t('dashboard.unknownClient')}
                    </p>
                    <p className="text-xs text-foreground line-clamp-1 dark:text-[#ffffff]">
                      {start
                        ? formatDateTime12Hour(start)
                        : t('dashboard.noScheduledTime')}
                    </p>
                    <span className="inline-flex items-center rounded px-2 py-0.5 text-[10px] font-medium bg-peach-50 text-dsp-link mt-[5px] dark:bg-brand500 dark:text-dsp-link">
                      {t(`dashboard.shiftStatus.${badgeKey}`)}
                    </span>
                  </div>
                  <span className="text-xs text-foreground shrink-0 dark:text-[#ffffff]">
                    {start ? formatTime12Hour(start) : ''}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-center text-sm text-muted-foreground py-8">
            {t('dashboard.noVisitHistory')}
          </p>
        )}
      </div>
    </>
  );
};

export default DashboardRecentShifts;
