import { useEffect, useState, useMemo } from 'react';

import { useGetActivityLogs } from '@api/activityLog';
import { useGetAuditLogs } from '@api/auditLog';
import { ActivityLogResponse } from '@api/repositories/activityLog';
import { AuditLogResponse } from '@api/repositories/auditLog';
import { ActivityLogDTO } from '@api/types/activityLog.dto';
import { AuditLogDTO } from '@api/types/auditLog.dto';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Tooltip from '@lib/Common/Tooltip';
import { ColumnDef, SortingState } from '@tanstack/react-table';
import clsx from 'clsx';
import moment from 'moment';
import { useTranslation } from 'react-i18next';

import { formatDateTime } from '@/helper/dateUtils';

export type AuditListRow = {
  id: string;
  source: 'activity' | 'http';
  actorUser?: ActivityLogDTO['actorUser'];
  description: string;
  status: 'SUCCESS' | 'FAILED';
  errorCode?: string;
  createdAt: string;
  activity?: ActivityLogDTO;
};

interface UseAuditLogsManagerProps {
  searchQuery: string;
  selectedDate: Date | string;
  role: { label: string; value: string };
  status: { label: string; value: string };
  onView: (row: AuditListRow) => void;
}

const isFailedStatus = (status?: string): boolean =>
  (status || '').toUpperCase() === 'FAILED';

const mapActivityRow = (row: ActivityLogDTO): AuditListRow => {
  const failed = isFailedStatus(row.status);
  return {
    id: row.id,
    source: 'activity',
    actorUser: row.actorUser,
    description: row.description || row.action || '-',
    status: failed ? 'FAILED' : 'SUCCESS',
    createdAt: row.createdAt,
    activity: row
  };
};

const mapHttpRow = (row: AuditLogDTO): AuditListRow => ({
  id: row.id,
  source: 'http',
  actorUser: row.actorUser,
  description: row.errorMessage || row.errorCode || row.operationType || '-',
  status: row.success ? 'SUCCESS' : 'FAILED',
  errorCode: row.errorCode ?? undefined,
  createdAt: row.createdAt
});

const useAuditLogsManager = ({
  searchQuery,
  selectedDate,
  role,
  status,
  onView
}: UseAuditLogsManagerProps) => {
  const { t } = useTranslation('auditLogs');
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sorting, setSorting] = useState<SortingState>([]);

  const dateIso = selectedDate
    ? moment(selectedDate).format('YYYY-MM-DD')
    : undefined;
  const sortColumn = sorting.length > 0 ? sorting[0].id : 'createdAt';
  const sortOrder =
    sorting.length > 0 ? (sorting[0].desc ? 'DESC' : 'ASC') : 'DESC';
  const statusValue = status.value || 'all';
  const includeFailedHttp = statusValue !== 'success';

  useEffect(() => {
    setPageIndex(1);
  }, [searchQuery, dateIso, role.value, statusValue]);

  const activityParams = useMemo(
    () => ({
      page: pageIndex,
      limit: pageSize,
      search: searchQuery,
      startDate: dateIso,
      endDate: dateIso,
      role: role.value === 'all' ? undefined : role.value,
      status: statusValue === 'all' ? undefined : statusValue,
      activityScope: 'high_level',
      sortColumn,
      sortOrder
    }),
    [
      pageIndex,
      pageSize,
      searchQuery,
      dateIso,
      role,
      statusValue,
      sortColumn,
      sortOrder
    ]
  );

  const failedHttpParams = useMemo(
    () => ({
      page: pageIndex,
      limit: pageSize,
      search: searchQuery,
      startDate: dateIso,
      endDate: dateIso,
      status: 'failed',
      hasErrorCode: true,
      sortColumn: sortColumn === 'user' ? 'createdAt' : sortColumn,
      sortOrder
    }),
    [pageIndex, pageSize, searchQuery, dateIso, sortColumn, sortOrder]
  );

  const { data: activityResponse, isLoading: isActivityLoading } =
    useGetActivityLogs(activityParams);
  const { data: failedHttpResponse, isLoading: isFailedHttpLoading } =
    useGetAuditLogs(failedHttpParams, includeFailedHttp);

  const activityData = activityResponse?.data as ActivityLogResponse;
  const failedHttpData = includeFailedHttp
    ? (failedHttpResponse?.data as AuditLogResponse)
    : undefined;
  const activityRows = activityData?.rows || [];
  const failedHttpRows = failedHttpData?.rows || [];

  const rows = useMemo(() => {
    const merged = [
      ...activityRows.map(mapActivityRow),
      ...failedHttpRows.map(mapHttpRow)
    ];
    const unique = new Map<string, AuditListRow>();
    merged.forEach((row) => unique.set(row.id, row));
    return [...unique.values()].sort((left, right) => {
      const leftTime = new Date(left.createdAt).getTime();
      const rightTime = new Date(right.createdAt).getTime();
      return sortOrder === 'ASC' ? leftTime - rightTime : rightTime - leftTime;
    });
  }, [activityRows, failedHttpRows, sortOrder]);

  const columns: ColumnDef<AuditListRow>[] = useMemo(
    () => [
      {
        id: 'user',
        accessorFn: (row) =>
          `${row.actorUser?.firstName || ''} ${row.actorUser?.lastName || ''}`.trim(),
        header: t('columns.username'),
        cell: (info) => (
          <span className="font-medium">
            {(info.getValue() as string) || t('system')}
          </span>
        )
      },
      {
        id: 'description',
        accessorFn: (row) => row.description,
        header: t('columns.description'),
        enableSorting: false,
        cell: ({ row }) => (
          <div className="block max-w-2xl min-w-52 whitespace-normal">
            <span>{row.original.description || '-'}</span>
            {row.original.status === 'FAILED' && row.original.errorCode ? (
              <span className="mt-1 block font-mono text-xs text-red-500">
                {row.original.errorCode}
              </span>
            ) : null}
          </div>
        )
      },
      {
        id: 'status',
        accessorKey: 'status',
        header: t('columns.status'),
        enableSorting: false,
        cell: ({ row }) => {
          const failed = row.original.status === 'FAILED';
          return (
            <span
              className={clsx(
                'inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide',
                failed
                  ? 'bg-red-50 text-red-600 dark:bg-red-900/40 dark:text-red-400'
                  : 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400'
              )}
            >
              {failed ? t('statusFailed') : t('statusSuccess')}
            </span>
          );
        }
      },
      {
        accessorKey: 'createdAt',
        header: t('columns.date'),
        cell: (info) => (
          <span className="whitespace-nowrap text-muted-foreground text-xs font-medium">
            {formatDateTime(info.getValue() as string)}
          </span>
        )
      },
      {
        id: 'actions',
        header: t('columns.actions'),
        enableSorting: false,
        meta: {
          headerClassName: 'text-center!',
          cellClassName: 'text-center'
        },
        cell: ({ row }) => (
          <div
            className="flex items-center justify-center"
            onClick={(event) => event.stopPropagation()}
          >
            <Tooltip content={<>{t('viewDetails')}</>} placement="top">
              <span className="inline-block">
                <Button
                  variant="none"
                  onClick={() => onView(row.original)}
                  className="p-1! rounded-md border-0 text-muted-foreground bg-transparent hover:bg-muted hover:text-primarybtn transition-colors"
                  icon={<Icon name="eye" className="icon-wrapper w-4 h-4" />}
                />
              </span>
            </Tooltip>
          </div>
        )
      }
    ],
    [onView, t]
  );

  return {
    columns,
    data: rows,
    isLoading: isActivityLoading || (includeFailedHttp && isFailedHttpLoading),
    total: (activityData?.total || 0) + (failedHttpData?.total || 0),
    pageIndex,
    setPageIndex,
    pageSize,
    setPageSize,
    sorting,
    setSorting,
    onSortingChange: setSorting
  };
};

export default useAuditLogsManager;
