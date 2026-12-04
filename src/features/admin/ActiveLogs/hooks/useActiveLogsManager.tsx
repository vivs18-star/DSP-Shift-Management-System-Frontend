import { useState, useMemo } from 'react';

import { useGetActivityLogs } from '@api/activityLog';
import { ActivityLogResponse } from '@api/repositories/activityLog';
import { ActivityLogDTO } from '@api/types/activityLog.dto';
import { ColumnDef, SortingState } from '@tanstack/react-table';
import clsx from 'clsx';
import moment from 'moment';
import { useTranslation } from 'react-i18next';

import { formatDateTime } from '@/helper/dateUtils';
import { formatRoleDisplayName } from '@/helper/roleDisplayName';

interface UseActiveLogsManagerProps {
  searchQuery: string;
  selectedDate: Date | string;
  role: { label: string; value: string };
  status: { label: string; value: string };
}

const useActiveLogsManager = ({
  searchQuery,
  selectedDate,
  role,
  status
}: UseActiveLogsManagerProps) => {
  const { t } = useTranslation('activeLogs');
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sorting, setSorting] = useState<SortingState>([]);

  const queryParams = useMemo(
    () => ({
      page: pageIndex,
      limit: pageSize,
      search: searchQuery,
      startDate: selectedDate
        ? moment(selectedDate).format('YYYY-MM-DD')
        : undefined,
      endDate: selectedDate
        ? moment(selectedDate).format('YYYY-MM-DD')
        : undefined,
      role: role.value === 'all' ? undefined : role.value,
      status: status.value === 'all' ? undefined : status.value,
      sortColumn: sorting.length > 0 ? sorting[0].id : 'createdAt',
      sortOrder:
        sorting.length > 0 ? (sorting[0].desc ? 'DESC' : 'ASC') : 'DESC'
    }),
    [pageIndex, pageSize, searchQuery, selectedDate, role, status, sorting]
  );

  const { data: apiResponse, isLoading } = useGetActivityLogs(queryParams);

  const responseData = apiResponse?.data as ActivityLogResponse;
  const rows = responseData?.rows || [];
  const total = responseData?.total || 0;

  const columns: ColumnDef<ActivityLogDTO>[] = useMemo(
    () => [
      {
        accessorKey: 'createdAt',
        header: t('columns.timestamp'),
        meta: {
          cellClassName: 'font-medium!'
        },
        cell: (info) => <>{formatDateTime(info.getValue() as string)}</>
      },
      {
        id: 'user',
        header: t('columns.user'),
        meta: {
          cellClassName: 'font-medium!'
        },
        cell: (info) => {
          const row = info.row.original;
          return (
            <>{`${row.actorUser?.firstName || ''} ${row.actorUser?.lastName || ''}`}</>
          );
        }
      },
      {
        id: 'role',
        header: t('columns.role'),
        cell: (info) => {
          const row = info.row.original;
          return (
            <>
              {formatRoleDisplayName(
                row.actorUser?.role?.name,
                row.actorUser?.role?.slug
              ) || '-'}
            </>
          );
        }
      },
      {
        accessorKey: 'action',
        header: t('columns.action'),
        cell: (info) => <>{info.getValue() as string}</>
      },
      {
        accessorKey: 'resource',
        header: t('columns.entity'),
        cell: (info) => <>{(info.getValue() as string) || '-'}</>
      },
      {
        accessorKey: 'description',
        header: t('columns.details'),
        meta: {
          cellClassName: 'whitespace-normal!'
        },
        cell: (info) => (
          <span className="max-w-md min-w-52 block">
            {info.getValue() as string}
          </span>
        )
      },
      {
        accessorKey: 'status',
        header: t('columns.status'),
        meta: {
          sortingThClassName: 'justify-center!',
          cellClassName: 'min-w-32'
        },
        cell: (info) => {
          const val = info.getValue() as string;
          const isSuccess = val === 'SUCCESS';
          return (
            <span
              className={clsx(
                'px-4 py-1 rounded-full text-11px font-semibold leading-4 capitalize inline-block w-full text-center',
                isSuccess
                  ? 'bg-green-100 border border-green-300 text-green-700 dark:text-green-400 dark:bg-green-900/40 dark:border-green-700 dark:text-green-400'
                  : 'bg-red-100 border border-reddark text-red-500'
              )}
            >
              {isSuccess ? t('statusSuccess') : t('statusFailed')}
            </span>
          );
        }
      }
    ],
    [t]
  );

  return {
    columns,
    data: rows,
    isLoading,
    total: total,
    pageIndex,
    setPageIndex,
    pageSize,
    setPageSize,
    sorting,
    setSorting,
    onSortingChange: setSorting
  };
};

export default useActiveLogsManager;
