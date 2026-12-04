import { useCallback, useEffect, useMemo } from 'react';

import { useLocalVisits } from '@api/newShift';
import { useGetOrganizationSettings } from '@api/organization';
import { useGetPendingAdjustmentVisitIds } from '@api/timeCardAdjustment';
import AppointmentCard from '@features/Caregiver/HomeVisits/AppointmentCard';
import DspShiftListFilters from '@features/Caregiver/HomeVisits/components/DspShiftListFilters';
import DspShiftListRow from '@features/Caregiver/HomeVisits/components/DspShiftListRow';
import {
  buildShiftListFilterSearchParams,
  filterShiftsByListFilters,
  getShiftListFilterKey,
  hasActiveShiftListFilters,
  hasDateOrStatusShiftListFilters,
  isShiftVisibleOnDspList,
  parseShiftListFiltersFromSearchParams,
  sortShiftsForTimeScope,
  type ShiftListFilterState
} from '@features/Caregiver/HomeVisits/utils/shiftListFilters';
import DspShiftHubBack from '@features/Caregiver/shared/DspShiftHubBack';
import { sortShiftsForDisplay } from '@helper/sortShifts';
import { useDataTable } from '@hooks/useDataTable';
import { useOfflineSync } from '@hooks/useOfflineFormSync';
import DataNotFound from '@lib/Common/ErrorBoundary/DataNotFound';
import { ServerListPagination } from '@lib/Common/ServerListPagination';
import { DspShiftListSkeleton } from '@lib/Common/Skeleton';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';

import { isValidVisitUuid } from '@/helper';
import { NewShiftSchemaType } from '@/types';

type HomeVisitsProps = {
  dashboard?: boolean;
  clientId?: string;
  presentation?: 'page' | 'embedded';
};

const HomeVisits = ({
  dashboard,
  clientId,
  presentation = 'page'
}: HomeVisitsProps) => {
  const { t } = useTranslation('dsp');
  const [searchParams, setSearchParams] = useSearchParams();
  const searchKey = searchParams.toString();
  const activeFilters = useMemo(
    () => parseShiftListFiltersFromSearchParams(new URLSearchParams(searchKey)),
    [searchKey]
  );
  const filterKey = getShiftListFilterKey(activeFilters);
  const hasFilters = hasActiveShiftListFilters(activeFilters);

  const { synced, isOnline, isSyncing } = useOfflineSync();
  const { data: lockSettings } = useGetOrganizationSettings();
  const { data: localVisitsResponse, refetch, isLoading } = useLocalVisits();

  // A stale cache entry or failed read can hand back something other than an
  // array of rows; `.filter` on it would throw (#1114).
  const localVisitsData = useMemo(
    () =>
      (Array.isArray(localVisitsResponse)
        ? localVisitsResponse.filter(
            (visit) => Boolean(visit) && typeof visit === 'object'
          )
        : []) as NewShiftSchemaType[],
    [localVisitsResponse]
  );

  const localShifts = useMemo(() => {
    let shifts = clientId
      ? localVisitsData?.filter(
          (shift: NewShiftSchemaType) => shift.clientId === clientId
        )
      : localVisitsData;

    shifts = shifts.filter(isShiftVisibleOnDspList);

    if (dashboard) {
      return sortShiftsForDisplay(shifts);
    }

    // Always apply list filters + time-scope sort on the full page.
    shifts = filterShiftsByListFilters(shifts, activeFilters);
    return sortShiftsForTimeScope(shifts, activeFilters.timeScope ?? 'all');
  }, [clientId, localVisitsData, dashboard, activeFilters]);

  const shiftsForList = localShifts;

  const visitIds = shiftsForList
    .map((shift: NewShiftSchemaType) => String(shift.id ?? ''))
    .filter(isValidVisitUuid);

  const { data: pendingVisitIds = [] } = useGetPendingAdjustmentVisitIds(
    visitIds,
    !dashboard && visitIds.length > 0 && isOnline
  );
  const pendingVisitIdSet = new Set(pendingVisitIds);

  const {
    data,
    totalCount,
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize
  } = useDataTable(shiftsForList, {
    defaultPageSize: dashboard ? 4 : 10,
    disableInternalSort: true
  });

  useEffect(() => {
    if (isOnline && synced) {
      refetch();
    } else if (!isOnline) {
      refetch();
    }
  }, [synced, refetch, isOnline]);

  useEffect(() => {
    setCurrentPage(1);
  }, [filterKey, setCurrentPage]);

  useEffect(() => {
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalCount, pageSize, setCurrentPage]);

  const onPageChange = (page: number) => {
    setCurrentPage(page);
  };

  const onPageSizeChange = (nextPageSize: number) => {
    setPageSize(nextPageSize);
    setCurrentPage(1);
  };

  const handleFiltersChange = useCallback(
    (filters: ShiftListFilterState) => {
      const nextParams = buildShiftListFilterSearchParams(
        searchParams,
        filters
      );
      setSearchParams(nextParams, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const isContentLoading =
    (isLoading || isSyncing || (isOnline && !synced)) &&
    shiftsForList.length === 0;

  const hasDateOrStatusFilters = hasDateOrStatusShiftListFilters(activeFilters);

  const emptyStateTitle = hasDateOrStatusFilters
    ? t('shifts.noMatchFilters')
    : activeFilters.timeScope === 'future'
      ? t('shifts.empty.noUpcoming')
      : activeFilters.timeScope === 'past'
        ? t('shifts.empty.noRecent')
        : t('shifts.noDataFound');

  const emptyStateDescription = hasFilters
    ? t('shifts.adjustFilters')
    : t('shifts.noDataDescription');

  return (
    <div className="w-full">
      {!dashboard && presentation === 'page' ? <DspShiftHubBack /> : null}
      <div className="relative">
        {!dashboard && (
          <div className="mb-[10px] space-y-[10px]">
            <DspShiftListFilters
              filters={activeFilters}
              onChange={handleFiltersChange}
            />
          </div>
        )}

        {/* Container */}
        {dashboard && isContentLoading ? (
          <div className="mb-6 rounded-lg border border-border bg-card p-4 sm:p-8">
            <h3 className="mb-6 text-lg text-foreground">
              {t('shifts.recentShifts')}
            </h3>
            <DspShiftListSkeleton count={2} />
          </div>
        ) : null}

        <div className="lg:bg-white lg:border lg:border-mediumDarkBorder lg:p-[20px] lg:rounded-[10px] dark:lg:bg-base400 dark:lg:border-base200">
          {dashboard && (
            <h3 className="mb-6 text-lg text-foreground">
              {t('shifts.recentShifts')}
            </h3>
          )}
          {!dashboard && (
            <h3 className="text-[16px] font-semibold text-grey500 mb-3 hidden lg:block">
              {t('shifts.title')}
            </h3>
          )}

          <div
            // className={
            //   dashboard ? 'min-h-[200px] space-y-2' : dspShiftListTokens.list
            // }
            className="grid gap-[10px] grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 lg:gap-[30px]"
          >
            {isContentLoading ? (
              <DspShiftListSkeleton count={dashboard ? 4 : pageSize} />
            ) : data.length > 0 ? (
              data.map((shift, index) =>
                dashboard ? (
                  <AppointmentCard
                    key={shift.id || index}
                    {...shift}
                    hasPendingTimeAdjustment={pendingVisitIdSet.has(
                      String(shift.id ?? '')
                    )}
                  />
                ) : (
                  <DspShiftListRow
                    key={shift.id || index}
                    {...shift}
                    lockSettings={lockSettings ?? null}
                    hasPendingTimeAdjustment={pendingVisitIdSet.has(
                      String(shift.id ?? '')
                    )}
                  />
                )
              )
            ) : (
              <DataNotFound
                title={emptyStateTitle}
                description={emptyStateDescription}
                parentClassName="py-12"
              />
            )}
          </div>

          <ServerListPagination
            enabled={!dashboard && !isContentLoading}
            totalCount={totalCount}
            pageIndex={currentPage}
            pageSize={pageSize}
            onPageChange={onPageChange}
            onPageSizeChange={onPageSizeChange}
          />
        </div>
      </div>
    </div>
  );
};

export default HomeVisits;
