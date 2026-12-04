import { useMemo } from 'react';

import { useFetchAllVisits } from '@api/newShift';
import { useOfflineClockEvents } from '@api/offlineClock';
import { OFFLINE_CLOCK_EVENT_STATUS } from '@api/types/offlineClock.dto';
import { AllVisitsResponse } from '@api/types/visits.dto';
import { SHIFT_STATUS } from '@constant/index';
import OfflineClockBadge from '@features/admin/ShiftsManagement/OfflineClockBadge';
import { collectPendingOfflineVisitIds } from '@features/admin/ShiftsManagement/offlineClockDisplay';
import { formatDateTime } from '@helper/dateUtils';
import { useTableManagement } from '@lib/Common/Table';
import { ColumnDef } from '@tanstack/react-table';
import { useTranslation } from 'react-i18next';

type VisitsTableData = {
  data?: AllVisitsResponse[];
  total?: number;
  currentPage?: number | string;
  rows?: AllVisitsResponse[];
};

function readVisitRows(payload: unknown): AllVisitsResponse[] {
  if (!payload || typeof payload !== 'object') return [];
  const p = payload as VisitsTableData;
  if (Array.isArray(p.rows)) return p.rows;
  if (Array.isArray(p.data)) return p.data;
  return [];
}

function readVisitTotal(payload: unknown, rows: AllVisitsResponse[]): number {
  if (!payload || typeof payload !== 'object') return rows.length;
  const total = (payload as VisitsTableData).total;
  return typeof total === 'number' ? total : rows.length;
}

const useVisitsManager = (
  isDashboard = false,
  onSessionClick?: (sessionId: string) => void
) => {
  const { t } = useTranslation('visits');
  const columnsToFetch = [
    'caregiver',
    'patient',
    'startedAt',
    'endedAt',
    'submittedAt',
    'address',
    'status',
    'draft',
    'documentationStatus',
    'careSessionId'
  ];

  const {
    apiData,
    currentPage: pageIndex,
    pageSize,
    setCurrentPage: setPageIndex,
    setPageSize,
    setSearchQuery,
    onSortingChange,
    sorting,
    setSorting,
    searchQuery
  } = useTableManagement<
    AllVisitsResponse[],
    object,
    ReturnType<typeof useFetchAllVisits>
  >({
    apiCall: (params: object) =>
      useFetchAllVisits(true, {
        ...params,
        columns: columnsToFetch
      }),
    initialQueryParams: {
      page: 1,
      limit: isDashboard ? 5 : 10
    }
  });

  const { data: tablePayload, isLoading, dataUpdatedAt } = apiData ?? {};
  const rows = readVisitRows(tablePayload);
  const total = readVisitTotal(tablePayload, rows);

  const { data: pendingOfflineEvents } = useOfflineClockEvents({
    status: OFFLINE_CLOCK_EVENT_STATUS.PENDING_REVIEW
  });
  const pendingOfflineVisitIds = useMemo(
    () => collectPendingOfflineVisitIds(pendingOfflineEvents),
    [pendingOfflineEvents]
  );

  const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const query = event.target.value;
    setSearchQuery(query);
    setPageIndex(1);
  };

  const columns: ColumnDef<AllVisitsResponse>[] = useMemo(
    () => [
      {
        accessorKey: 'patient.firstName',
        header: t('columns.patient'),
        meta: {
          cellClassName: '!whitespace-normal min-w-64'
        },
        cell: ({ row }) => (
          <>
            {`${row.original.patient.firstName || ''} ${row.original.patient.lastName || ''}`}
          </>
        )
      },
      {
        accessorKey: 'careGiverName',
        header: t('columns.careGiver'),
        cell: ({ row }) => (
          <>
            {`${row.original.dsp?.firstName || ''} ${row.original.dsp?.lastName || ''}`}
          </>
        )
      },
      {
        accessorKey: 'startedAt',
        header: t('columns.startTime'),
        cell: ({ row }) => <>{formatDateTime(row.getValue('startedAt'))}</>
      },
      {
        accessorKey: 'endedAt',
        header: t('columns.endTime'),
        cell: ({ row }) => <>{formatDateTime(row.getValue('endedAt'))}</>
      },
      {
        accessorKey: 'submittedAt',
        header: t('columns.submittedAt'),
        cell: ({ row }) => <>{formatDateTime(row.getValue('submittedAt'))}</>
      },
      {
        accessorKey: 'address',
        header: t('columns.address'),
        meta: {
          cellClassName: '!whitespace-normal min-w-72'
        },
        cell: ({ row }) => <>{row.getValue('address')}</>
      },
      {
        accessorKey: 'status',
        header: t('columns.status'),
        cell: ({ row }) => {
          const status =
            row.original.status || (row.original.draft ? 'DRAFT' : 'COMPLETED');
          const styles: Record<string, string> = {
            [SHIFT_STATUS.COMPLETED]:
              'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
            [SHIFT_STATUS.APPROVED]:
              'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
            [SHIFT_STATUS.RUNNING]:
              'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
            [SHIFT_STATUS.DRAFT]: 'bg-muted text-foreground',
            [SHIFT_STATUS.PENDING_CLOCKIN]:
              'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
            [SHIFT_STATUS.CANCELLED]:
              'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
            [SHIFT_STATUS.IN_REVIEW]:
              'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300'
          };
          return (
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${styles[status] ?? 'bg-muted text-foreground'}`}
              >
                {status}
              </span>
              {row.original.id &&
              pendingOfflineVisitIds.has(row.original.id) ? (
                <OfflineClockBadge />
              ) : null}
            </div>
          );
        },
        enableSorting: true
      },
      {
        accessorKey: 'documentationStatus',
        header: t('columns.docs'),
        cell: ({ row }) => {
          const docStatus = row.original.documentationStatus;
          if (!docStatus)
            return <span className="text-xs text-muted-foreground">—</span>;
          return docStatus === 'INCOMPLETE' ? (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300">
              {t('docsIncomplete')}
            </span>
          ) : (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300">
              {t('docsComplete')}
            </span>
          );
        },
        enableSorting: true
      },
      {
        accessorKey: 'careSessionId',
        header: t('columns.session', { defaultValue: 'Session' }),
        cell: ({ row }) => {
          const sessionId = row.original.careSessionId;
          const isTwoToOne = Boolean(row.original.hadTwoToOneCare);
          if (!sessionId || !isTwoToOne) {
            return <span className="text-xs text-muted-foreground">—</span>;
          }
          return (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSessionClick?.(sessionId);
              }}
              className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300 hover:bg-violet-200 dark:hover:bg-violet-900/50 cursor-pointer transition-colors"
            >
              2:1
            </button>
          );
        },
        enableSorting: false
      }
    ],
    [t, onSessionClick, pendingOfflineVisitIds]
  );

  return {
    columns,
    data: rows,
    total,
    pageIndex,
    pageSize,
    setPageSize,
    handleSearchChange,
    sorting,
    setSorting,
    onSortingChange,
    isLoading,
    dataUpdatedAt,
    searchQuery,
    setPageIndex
  };
};

export default useVisitsManager;
