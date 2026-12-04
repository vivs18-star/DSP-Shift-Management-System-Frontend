import React, { useEffect, useMemo } from 'react';

import { USER_KEYS_NAME } from '@api/common/user.queryKey';
import { UserDTO } from '@api/types/user.dto';
import { useGetUserList, useUpdateUserStatus } from '@api/user';
import { GRID_VIEW_PAGE_SIZE, USER_STATUS } from '@constant/index';
import {
  combineName,
  formatPhoneNumber,
  formatRoleDisplayName
} from '@helper/index';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import { useTableManagement } from '@lib/Common/Table';
import Tooltip from '@lib/Common/Tooltip';
import { currentUser } from '@redux/ducks/user';
import { useQueryClient } from '@tanstack/react-query';
import { ColumnDef } from '@tanstack/react-table';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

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

const ALL_USERS_LIST_COLUMNS = [
  'id',
  'firstName',
  'lastName',
  'email',
  'phone',
  'status',
  'role',
  'createdAt'
] as const;

function useAllUsersListApi(params: object, id?: string | number) {
  void id;
  return useGetUserList<UserDTO>({
    columns: [...ALL_USERS_LIST_COLUMNS],
    ...params
  });
}

const useAllUsersManagement = ({
  isDashboard = false,
  role,
  status,
  dspId,
  onViewClick,
  onEditClick,
  onDeleteClick,
  onReinviteClick
}: {
  isDashboard?: boolean;
  role?: string;
  status?: string;
  dspId?: string;
  onViewClick?: (id: string) => void;
  onEditClick?: (id: string) => void;
  onDeleteClick?: (id: string) => void;
  onReinviteClick?: (id: string) => void;
  currentUserRole?: string;
}) => {
  const { t } = useTranslation('allUsers');

  const initialQueryParams = useMemo(
    () => ({
      page: 1,
      sortColumn: 'createdAt',
      sortOrder: 'desc',
      limit: isDashboard ? 5 : GRID_VIEW_PAGE_SIZE,
      userType: role || undefined,
      status: status || undefined,
      dspId: dspId || undefined,
      excludeSelf: 'true'
    }),
    [isDashboard, role, status, dspId]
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
    searchQuery
  } = useTableManagement<
    Partial<UserDTO>[],
    object,
    ReturnType<typeof useGetUserList<UserDTO>>
  >({
    apiCall: useAllUsersListApi,
    initialQueryParams,
    defaultPageSize: isDashboard ? 5 : GRID_VIEW_PAGE_SIZE
  });

  useEffect(() => {
    setPageIndex(1);
  }, [role, status, dspId, setPageIndex]);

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

  const user = useSelector(currentUser);

  const { data, isLoading, isFetching, dataUpdatedAt } = apiData ?? {};
  const { rows, total } = React.useMemo(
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

  const columns = React.useMemo<ColumnDef<UserDTO>[]>(
    () => [
      {
        accessorKey: 'firstName',
        header: t('columns.name'),
        cell: ({ row }) => (
          <span className="font-bold text-foreground">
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
        accessorKey: 'email',
        header: t('columns.email'),
        cell: ({ row }) => (
          <span className="text-muted-foreground">{row.original.email}</span>
        ),
        enableSorting: !isDashboard
      },
      {
        accessorKey: 'phone',
        header: t('columns.phone'),
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            {formatPhoneNumber(row.original.phone)}
          </span>
        ),
        enableSorting: !isDashboard
      },
      {
        accessorKey: 'role',
        header: t('columns.role'),
        cell: ({ row }) => {
          const role = row.original?.role;
          return (
            <div className="bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-400 text-11px font-bold px-2.5 py-1 rounded tracking-wider inline-block">
              {formatRoleDisplayName(role?.name, role?.slug) || '-'}
            </div>
          );
        },
        enableSorting: !isDashboard
      },
      {
        accessorKey: 'status',
        header: t('columns.status'),
        cell: ({ row }) => {
          const status = row.original?.status;
          return (
            <div
              className={clsx(
                'text-11px font-bold px-2.5 py-1 rounded uppercase tracking-wider inline-block',
                status === USER_STATUS.ACTIVE
                  ? 'bg-green-500/10 text-green-700 dark:text-green-400 border border-green-500/40'
                  : status === USER_STATUS.INVITED
                    ? 'bg-invitedlight text-invited dark:bg-amber-500/10 dark:text-amber-400 dark:border dark:border-amber-500/40'
                    : 'bg-red-500/10 text-red-700 dark:text-red-400 border border-red-500/40'
              )}
            >
              {status === USER_STATUS.ACTIVE
                ? t('statusActive')
                : status === USER_STATUS.INACTIVE
                  ? t('statusInactive')
                  : status === USER_STATUS.INVITED
                    ? t('statusInvited')
                    : status}
            </div>
          );
        },
        enableSorting: !isDashboard
      },
      ...(!isDashboard &&
      (!!onViewClick || !!onEditClick || !!onDeleteClick || !!onReinviteClick)
        ? [
            {
              id: 'actions',
              header: t('columns.actions'),
              enableSorting: false,
              cell: ({ row }: { row: { original: UserDTO } }) => {
                const targetUser = row.original;
                const isTargetSuperAdmin =
                  targetUser.role?.slug === 'SUPERADMIN';

                // SuperAdmin can manage any user (including role edits for all accounts).
                // Non-SuperAdmin users cannot edit/delete SuperAdmin accounts.
                const isActorSuperAdmin = user.role?.slug === 'SUPERADMIN';
                const canManage = isActorSuperAdmin || !isTargetSuperAdmin;

                if (!canManage && !onViewClick) return <div className="w-20" />;

                return (
                  <div className="flex items-center gap-2">
                    {onViewClick && (
                      <Tooltip
                        content={<>{t('tooltips.view')}</>}
                        placement="top"
                      >
                        <span className="inline-block">
                          <Button
                            variant="none"
                            className="p-2! rounded-lg border border-border text-muted-foreground bg-card hover:bg-primary/10 transition-all"
                            onClick={() =>
                              targetUser.id && onViewClick(targetUser.id)
                            }
                            icon={
                              <Icon
                                name="eye"
                                className="w-4 h-4 text-muted-foreground"
                              />
                            }
                          />
                        </span>
                      </Tooltip>
                    )}
                    {canManage && onEditClick && (
                      <Tooltip
                        content={<>{t('tooltips.edit')}</>}
                        placement="top"
                      >
                        <span className="inline-block">
                          <Button
                            variant="none"
                            className="p-2! rounded-lg border border-border text-muted-foreground bg-card hover:bg-primary/10 transition-all"
                            onClick={() =>
                              targetUser.id && onEditClick(targetUser.id)
                            }
                            icon={
                              <Icon
                                name="edit"
                                className="w-4 h-4 text-muted-foreground"
                              />
                            }
                          />
                        </span>
                      </Tooltip>
                    )}
                    {canManage &&
                      onReinviteClick &&
                      targetUser.status === 'INVITED' && (
                        <Tooltip
                          content={<>{t('tooltips.reinvite')}</>}
                          placement="top"
                        >
                          <span className="inline-block">
                            <Button
                              variant="none"
                              className="p-2! rounded-lg border border-amber-500/40 text-amber-600 dark:text-amber-400 bg-transparent hover:bg-amber-500/10 transition-all"
                              onClick={() =>
                                targetUser.id && onReinviteClick(targetUser.id)
                              }
                              icon={<Icon name="reset" className="w-4 h-4" />}
                            />
                          </span>
                        </Tooltip>
                      )}
                    {canManage && onDeleteClick && (
                      <Tooltip
                        content={<>{t('tooltips.delete')}</>}
                        placement="top"
                      >
                        <span className="inline-block">
                          <Button
                            variant="none"
                            className="p-2! rounded-lg border border-red-500/40 bg-transparent hover:bg-red-500/10 transition-all"
                            onClick={() =>
                              targetUser.id && onDeleteClick(targetUser.id)
                            }
                            icon={
                              <Icon
                                name="close"
                                className="w-4 h-4 text-red-500"
                              />
                            }
                          />
                        </span>
                      </Tooltip>
                    )}
                  </div>
                );
              }
            } as ColumnDef<UserDTO>
          ]
        : [])
    ],
    [
      isDashboard,
      onViewClick,
      onEditClick,
      onDeleteClick,
      onReinviteClick,
      t,
      user.role?.slug
    ]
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
    isLoading: listLoading,
    dataUpdatedAt,
    searchQuery,
    setPageIndex,
    handleToggleStatus
  };
};

export default useAllUsersManagement;
