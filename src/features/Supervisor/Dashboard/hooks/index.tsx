import { useMemo, useRef, useState } from 'react';

import { SUPERVISOR_KEYS_NAME } from '@api/common/supervisor.queryKey';
import {
  getCaregiverList,
  getPatientList,
  useInfiniteVisitsQuery
} from '@api/supervisor';
import { VisitCardResponse } from '@api/types/supervisor.dto';
import { FIELD_TYPE } from '@constant/index';
import { useInfiniteScroll } from '@hooks/useInfiniteQuery';

import { FilterDataType } from '../types';

import type { CommonFilterField } from '@lib/Common/Filter';

export interface FilterStateType {
  dspId?: string;
  clientId?: string;
  startDate?: string;
  endDate?: string;
}

const useSuperVisorDashboard = () => {
  const [isVisible, setIsVisible] = useState(false);
  const [filters, setFilters] = useState<FilterDataType>({});

  const columns = [
    'id',
    'serviceType',
    'notes',
    'createdAt',
    'updatedAt',
    'address'
  ];

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } =
    useInfiniteVisitsQuery({
      ...(filters?.caregiver ? { dspId: filters.caregiver?.value } : {}),
      ...(filters?.patient ? { clientId: filters.patient?.value } : {}),
      ...(filters?.dateRange?.startDate
        ? { startDate: filters?.dateRange?.startDate }
        : {}),
      ...(filters?.dateRange?.endDate
        ? { endDate: filters?.dateRange?.endDate }
        : {}),
      columns
    });

  const loaderRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const filterButtonRef = useRef<HTMLButtonElement | null>(null);

  const handleToggle = () => {
    setIsVisible((prev) => !prev);
  };

  const filterFields = useMemo(
    () =>
      [
        {
          type: FIELD_TYPE.ASYNC_SELECT,
          name: 'caregiver',
          label: 'Caregiver',
          queryKey: SUPERVISOR_KEYS_NAME.GET_CAREGIVER_LIST,
          queryFn: getCaregiverList,
          isMulti: false
        },
        {
          type: FIELD_TYPE.ASYNC_SELECT,
          name: 'patient',
          label: 'Patient',
          queryKey: SUPERVISOR_KEYS_NAME.GET_PATIENT_LIST,
          queryFn: getPatientList,
          isMulti: false
        },
        {
          type: FIELD_TYPE.DATE_RANGE,
          name: 'dateRange',
          label: 'Visit Date',
          maxDate: new Date()
        }
      ] as CommonFilterField<FilterDataType>[],
    []
  );

  useInfiniteScroll({
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    triggerRef: loaderRef,
    rootRef: scrollContainerRef
  });

  const visits = useMemo((): VisitCardResponse[] => {
    const pages = data?.pages ?? [];
    return pages.flatMap((page) => {
      if (Array.isArray(page)) {
        return page as VisitCardResponse[];
      }
      if (
        page &&
        typeof page === 'object' &&
        'rows' in page &&
        Array.isArray((page as { rows?: unknown }).rows)
      ) {
        return (page as { rows: VisitCardResponse[] }).rows;
      }
      if (
        page &&
        typeof page === 'object' &&
        'data' in page &&
        Array.isArray((page as { data?: unknown }).data)
      ) {
        return (page as { data: VisitCardResponse[] }).data;
      }
      return [];
    });
  }, [data]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.caregiver) count++;
    if (filters.patient) count++;
    if (filters.dateRange?.startDate || filters.dateRange?.endDate) count++;
    return count;
  }, [filters]);

  const handleApplyFilter = (vals: FilterDataType) => {
    setIsVisible(false);
    setFilters({ ...vals });
  };

  return {
    visits,
    loaderRef,
    scrollContainerRef,
    isFetchingNextPage,
    hasNextPage,
    isVisible,
    filterButtonRef,
    handleToggle,
    filterFields,
    filters,
    activeFilterCount,
    handleApplyFilter,
    isLoading,
    setFilters,
    setIsVisible
  };
};

export default useSuperVisorDashboard;
