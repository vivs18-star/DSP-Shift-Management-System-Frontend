import { useMemo, useState } from 'react';

import { USER_KEYS_NAME } from '@api/common/user.queryKey';
import { USER_ROLE, UserDTO } from '@api/types/user.dto';
import { useGetUserList, useUpdateUserStatus } from '@api/user';
import {
  GRID_VIEW_PAGE_SIZE,
  SHIFT_STATUS,
  USER_STATUS
} from '@constant/index';
import { formatTime12Hour } from '@helper/dateUtils';
import { combineName, formatPhoneNumber } from '@helper/index';
import Chip from '@lib/Common/Chip';
import { useTableManagement } from '@lib/Common/Table';
import Tooltip from '@lib/Common/Tooltip';
import { useQueryClient } from '@tanstack/react-query';
import { ColumnDef } from '@tanstack/react-table';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import DspActionsMenu from '../components/DspActionsMenu';
import { toUserListFilterParams } from '../utils/dspListQueryParams';

import type { DspManagementFilterQuery } from '../components/DspManagementFilters';

function readUserListPage<T>(payload: unknown): { rows: T[]; total: number } {
  if (!payload || typeof payload !== 'object') {
    return { rows: [], total: 0 };
  }
  const p = payload as Record<string, unknown>;
  const inner =
    p.data && typeof p.data === 'object' && !Array.isArray(p.data)
      ? (p.data as Record<string, unknown>)
      : p;
  const rows = Array.isArray(inner.rows)
    ? (inner.rows as T[])
    : Array.isArray(inner.data)
      ? (inner.data as T[])
      : [];
  const total = typeof inner.total === 'number' ? inner.total : rows.length;
  return { rows, total };
}

const useUserManagement = ({
  isDashboard = false,
  onDeleteClick,
  onEditClick,
  onViewDetailsClick,
  onToggleStatusClick,
  onAvailabilityClick,
  listFilters = {},
  listEnabled = true,
  initialSearchQuery = ''
}: {
  isDashboard?: boolean;
  onDeleteClick?: (id: string) => void;
  onEditClick?: (id: string) => void;
  onViewDetailsClick?: (id: string) => void;
  onToggleStatusClick?: (user: UserDTO) => void;
  onAvailabilityClick?: (id: string) => void;
  listFilters?: DspManagementFilterQuery;
  listEnabled?: boolean;
  initialSearchQuery?: string;
}) => {
  const { t } = useTranslation('users');
  const columnsToGet = [
    'id',
    'firstName',
    'lastName',
    'email',
    'phone',
    'status',
    'createdAt'
  ];

  const listFilterParams = useMemo(
    () => toUserListFilterParams(listFilters),
    [listFilters]
  );

  const initialQueryParams = useMemo(
    () => ({
      page: 1,
      sortColumn: isDashboard ? 'createdAt' : 'firstName',
      sortOrder: isDashboard ? 'desc' : 'asc',
      limit: isDashboard ? 5 : GRID_VIEW_PAGE_SIZE,
      userType: USER_ROLE.DSP,
      excludeSelf: 'true',
      ...listFilterParams
    }),
    [isDashboard, listFilterParams]
  );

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
    searchQuery,
    debouncedQuery
  } = useTableManagement<
    Partial<UserDTO>[],
    object,
    ReturnType<typeof useGetUserList<UserDTO>>
  >({
    apiCall: (params: object) =>
      // useTableManagement treats apiCall as a hook factory.
      // eslint-disable-next-line react-hooks/rules-of-hooks -- intentional for useTableManagement
      useGetUserList({
        columns: columnsToGet,
        ...params,
        ...listFilterParams,
        enabled: listEnabled
      }),
    initialQueryParams,
    defaultPageSize: isDashboard ? 5 : GRID_VIEW_PAGE_SIZE,
    defaultSearchQuery: initialSearchQuery
  });

  const queryClient = useQueryClient();

  const { mutateAsync: updateUserStatus } = useUpdateUserStatus();

  const handleToggleStatus = async (user: UserDTO) => {
    try {
      const newStatus =
        user.status === USER_STATUS.ACTIVE
          ? USER_STATUS.INACTIVE
          : USER_STATUS.ACTIVE;
      await updateUserStatus({
        id: user.id,
        data: {
          status: newStatus
        }
      });
      queryClient.invalidateQueries({ queryKey: [USER_KEYS_NAME.LIST] });
    } catch (error) {
      console.error('Error updating status', error);
    }
  };

  const { data, isLoading, isFetching, dataUpdatedAt } = apiData ?? {};
  const { rows, total } = useMemo(
    () => readUserListPage<UserDTO>(data),
    [data]
  );
  const listLoading =
    isLoading || (isFetching && rows.length === 0 && total > 0);

  const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const query = event.target.value;
    setSearchQuery(query);
    setPageIndex(1);
  };

  const [assignClientId, setAssignClientId] = useState<string | null>(null);

  const toggleAssignClientModal = (id?: string) => {
    if (id) {
      setAssignClientId(id);
    } else {
      setAssignClientId(null);
    }
  };

  const hasActions =
    !!onViewDetailsClick ||
    !!onEditClick ||
    !!onDeleteClick ||
    !!onAvailabilityClick ||
    !!onToggleStatusClick;

  const columns: ColumnDef<UserDTO>[] = [
    {
      accessorKey: 'firstName',
      header: t('columns.name'),
      cell: ({ row }) => (
        <span className="font-medium">
          {row?.original?.firstName &&
            row?.original?.lastName &&
            combineName({
              names: [row?.original?.firstName, row?.original?.lastName]
            })}
        </span>
      ),
      enableSorting: !isDashboard
    },
    {
      accessorKey: 'phone',
      header: t('columns.phone'),
      cell: ({ row }) => (
        <span className="text-muted-foreground">
          {formatPhoneNumber(row.original.phone) || '-'}
        </span>
      ),
      enableSorting: !isDashboard
    },
    // {
    //   accessorKey: 'role',
    //   header: 'Role',
    //   cell: ({ row }) => {
    //     const role = row.original?.role;
    //     return <>{role?.name || '-'}</>;
    //   },
    //   enableSorting: !isDashboard
    // },
    {
      accessorKey: 'caregiverPatients',
      header: t('columns.assignClient'),
      cell: ({ row }) => {
        const items =
          row.original?.caregiverPatients?.flatMap((cp) => {
            const patient = cp?.patient;
            if (!patient?.id) return [];
            const label =
              `${patient.firstName || ''} ${patient.lastName || ''}`.trim();
            return [{ id: patient.id, label: label || '-' }];
          }) ?? [];
        if (items.length) {
          return <Chip items={items} />;
        }
        const clientCount = row.original?.clientCount;
        return <>{clientCount ? clientCount : '-'}</>;
      },
      enableSorting: false
    },
    {
      id: 'currentStatus',
      header: t('columns.currentStatus'),
      accessorKey: 'currentVisit',
      cell: ({ row }) => {
        const allVisits =
          row.original.currentVisits ??
          (row.original.currentVisit ? [row.original.currentVisit] : []);
        if (allVisits.length === 0) {
          return <span className="text-muted-foreground">—</span>;
        }
        const runningVisits = allVisits.filter(
          (v) => v.status === SHIFT_STATUS.RUNNING
        );
        const pendingVisits = allVisits.filter(
          (v) => v.status === SHIFT_STATUS.PENDING_CLOCKIN
        );

        return (
          <div className="flex flex-col gap-1.5">
            {runningVisits.length > 0 && (
              <div>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                  {t('status.clientCare')}
                </span>
                <div className="flex flex-wrap items-center gap-1 mt-1">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-green-50 text-green-800 border border-green-200">
                    {runningVisits[0].clientName}
                  </span>
                  {runningVisits.length > 1 && (
                    <Tooltip
                      content={
                        <div className="flex flex-col gap-1.5 py-0.5">
                          {runningVisits.slice(1).map((v, i) => (
                            <span key={i} className="text-xs text-white">
                              {v.clientName}
                            </span>
                          ))}
                        </div>
                      }
                    >
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-green-50 text-green-800 border border-green-200 cursor-default">
                        {t('status.more', { count: runningVisits.length - 1 })}
                      </span>
                    </Tooltip>
                  )}
                </div>
                <div className="text-[10px] text-muted-foreground mt-0.5">
                  {t('status.since', {
                    time: formatTime12Hour(runningVisits[0].startedAt)
                  })}
                </div>
              </div>
            )}
            {pendingVisits.length > 0 && (
              <div>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-200">
                  {t('status.pendingClockin')}
                </span>
                <div className="flex flex-wrap items-center gap-1 mt-1">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
                    {pendingVisits[0].clientName}
                  </span>
                  {pendingVisits.length > 1 && (
                    <Tooltip
                      content={
                        <div className="flex flex-col gap-1.5 py-0.5">
                          {pendingVisits.slice(1).map((v, i) => (
                            <span key={i} className="text-xs text-white">
                              {v.clientName}
                              {v.queuePosition ? ` (#${v.queuePosition})` : ''}
                            </span>
                          ))}
                        </div>
                      }
                    >
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200 cursor-default">
                        {t('status.more', { count: pendingVisits.length - 1 })}
                      </span>
                    </Tooltip>
                  )}
                </div>
                <div className="text-[10px] text-amber-700 mt-0.5">
                  {t('status.inQueue', {
                    position: pendingVisits[0].queuePosition
                  })}
                  {pendingVisits[0].waitTime
                    ? ` · ${pendingVisits[0].waitTime}`
                    : ''}
                </div>
              </div>
            )}
          </div>
        );
      },
      enableSorting: false
    },
    {
      accessorKey: 'status',
      header: t('columns.status'),
      meta: {
        sortingThClassName: '!justify-center',
        headerClassName: '!text-center',
        cellClassName: 'text-center'
      },
      cell: ({ row }) => {
        const status = row.original?.status;
        return (
          <>
            {status ? (
              <span
                className={clsx(
                  'py-1 px-4 rounded-full text-center font-semibold text-13px leading-5 capitalize',
                  status === USER_STATUS.ACTIVE
                    ? 'bg-green-500/10 text-green-700 dark:text-green-400 border border-green-500/40'
                    : status === USER_STATUS.INVITED
                      ? 'bg-invitedlight text-invited dark:bg-amber-500/10 dark:text-amber-400 dark:border dark:border-amber-500/40'
                      : 'bg-red-500/10 text-red-700 dark:text-red-400 border border-red-500/40'
                )}
              >
                {t(`status.${status}`, { defaultValue: status })}
              </span>
            ) : (
              '-'
            )}
          </>
        );
      },
      enableSorting: !isDashboard
    },
    ...(hasActions
      ? [
          {
            accessorKey: 'actions',
            header: t('columns.actions'),
            meta: {
              headerClassName: 'text-center!',
              cellClassName: 'text-center'
            },
            cell: ({ row }: { row: { original: UserDTO } }) => {
              const userId = row?.original?.id;

              return (
                <div
                  className="flex items-center justify-center"
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.stopPropagation()}
                >
                  <DspActionsMenu
                    onViewDetails={
                      onViewDetailsClick && userId
                        ? () => onViewDetailsClick(userId)
                        : undefined
                    }
                    onEdit={
                      onEditClick && userId
                        ? () => onEditClick(userId)
                        : undefined
                    }
                    onAssignClient={
                      onEditClick && userId
                        ? () => toggleAssignClientModal(userId)
                        : undefined
                    }
                    onToggleStatus={
                      onToggleStatusClick
                        ? () => onToggleStatusClick(row.original)
                        : undefined
                    }
                    onAvailability={
                      onAvailabilityClick && userId
                        ? () => onAvailabilityClick(userId)
                        : undefined
                    }
                    onDelete={
                      onDeleteClick && userId
                        ? () => onDeleteClick(userId)
                        : undefined
                    }
                  />
                </div>
              );
            },
            enableSorting: false
          } as ColumnDef<UserDTO>
        ]
      : [])
  ];

  return {
    columns,
    data: rows as UserDTO[],
    total,
    pageIndex,
    pageSize,
    setPageSize,
    handleSearchChange,
    sorting,
    setSorting,
    onSortingChange,
    isLoading: listLoading,
    dataUpdatedAt,
    searchQuery,
    debouncedSearchQuery: debouncedQuery,
    setPageIndex,
    assignClientId,
    setAssignClientId,
    toggleAssignClientModal,
    handleToggleStatus
  };
};

export default useUserManagement;
