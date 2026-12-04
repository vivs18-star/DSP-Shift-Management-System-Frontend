import { useMemo, useState } from 'react';

import { useGetCareCoordinatorList } from '@api/careCoordinator';
import {
  CareCoordinatorDTO,
  COORDINATOR_TYPE_LABELS,
  CoordinatorType
} from '@api/types/careCoordinator.dto';
import { tableActionDeleteButtonClass } from '@lib/Common/actionIconButtonClasses';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import { useTableManagement } from '@lib/Common/Table';
import Tooltip from '@lib/Common/Tooltip';
import { ColumnDef } from '@tanstack/react-table';
import { useTranslation } from 'react-i18next';

import { formatPhoneNumber } from '@/helper';

const CARE_COORDINATOR_LIST_COLUMNS = [
  'id',
  'firstName',
  'lastName',
  'email',
  'phone',
  'type',
  'clientCount',
  'createdAt'
];

const useCareCoordinatorManagement = ({
  isDashboard = false,
  onViewClick,
  onDeleteClick,
  toggleFormModal,
  typeFilter
}: {
  isDashboard?: boolean;
  onViewClick?: (id: string) => void;
  onDeleteClick?: (id: string) => void;
  toggleFormModal?: (id?: string) => void;
  typeFilter: CoordinatorType | 'all';
}) => {
  const { t } = useTranslation('careCoordinators');

  const initialQueryParams = useMemo(
    () => ({
      page: 1,
      limit: isDashboard ? 5 : 10,
      columns: CARE_COORDINATOR_LIST_COLUMNS,
      ...(typeFilter !== 'all' ? { type: typeFilter } : {})
    }),
    [isDashboard, typeFilter]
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
    Partial<CareCoordinatorDTO>[],
    object,
    ReturnType<typeof useGetCareCoordinatorList<CareCoordinatorDTO>>
  >({
    apiCall: (params: object) =>
      // Invoked during useTableManagement render, so this stays a hook call.
      // eslint-disable-next-line react-hooks/rules-of-hooks
      useGetCareCoordinatorList({ ...params }),
    initialQueryParams,
    defaultPageSize: isDashboard ? 5 : 10
  });

  const { data: listResponse, isLoading } = apiData ?? {};
  const rows = (listResponse?.rows ?? []) as Partial<CareCoordinatorDTO>[];

  const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const query = event.target.value;
    setSearchQuery(query);
    setPageIndex(1);
  };

  const hasActions = !!onViewClick || !!toggleFormModal || !!onDeleteClick;

  const columns: ColumnDef<Partial<CareCoordinatorDTO>>[] = [
    {
      accessorKey: 'name',
      header: t('columns.name'),
      cell: ({ row }) => (
        <span className="font-medium">
          {`${row?.original?.firstName ?? ''} ${row?.original?.lastName ?? ''}`.trim() ||
            '-'}
        </span>
      ),
      enableSorting: !isDashboard
    },
    {
      accessorKey: 'email',
      header: t('columns.email'),
      cell: ({ row }) => <>{row?.original?.email ?? '-'}</>,
      enableSorting: !isDashboard
    },
    {
      accessorKey: 'phone',
      header: t('columns.phone'),
      cell: ({ row }) => <>{formatPhoneNumber(row?.original?.phone) || '-'}</>,
      enableSorting: !isDashboard
    },
    {
      accessorKey: 'type',
      header: t('columns.type'),
      cell: ({ row }) => {
        const coordType = row?.original?.type;
        return (
          <span>
            {coordType
              ? t(`types.${coordType}`, {
                  defaultValue:
                    COORDINATOR_TYPE_LABELS[coordType as CoordinatorType] ??
                    coordType
                })
              : '-'}
          </span>
        );
      },
      enableSorting: !isDashboard
    },
    {
      accessorKey: 'clientCount',
      header: t('columns.clients'),
      cell: ({ row }) => <>{row?.original?.clientCount ?? 0}</>,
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
            cell: ({
              row
            }: {
              row: { original: Partial<CareCoordinatorDTO> };
            }) => {
              const coordinatorId = row?.original?.id;
              return (
                <div className="flex items-center justify-center gap-2.5">
                  {onViewClick && (
                    <Tooltip
                      content={<>{t('tooltips.view')}</>}
                      placement="top"
                    >
                      <span className="inline-block">
                        <Button
                          variant="none"
                          onClick={() =>
                            coordinatorId && onViewClick(coordinatorId)
                          }
                          className="p-2! rounded-lg border border-blacklight text-muted-foreground bg-transparent hover:bg-primarybtn hover:text-white transition-all duration-300 ease-in-out"
                          icon={
                            <Icon
                              name="eye"
                              className="icon-wrapper w-18px h-18px"
                            />
                          }
                        />
                      </span>
                    </Tooltip>
                  )}
                  {toggleFormModal && (
                    <Tooltip
                      content={<>{t('tooltips.edit')}</>}
                      placement="top"
                    >
                      <span className="inline-block">
                        <Button
                          variant="none"
                          onClick={() =>
                            coordinatorId && toggleFormModal(coordinatorId)
                          }
                          className="p-2! rounded-lg border border-blacklight text-muted-foreground bg-transparent hover:bg-primarybtn hover:text-white transition-all duration-300 ease-in-out"
                          icon={
                            <Icon
                              name="edit"
                              className="icon-wrapper w-18px h-18px"
                            />
                          }
                        />
                      </span>
                    </Tooltip>
                  )}
                  {onDeleteClick && (
                    <Tooltip
                      content={<>{t('tooltips.delete')}</>}
                      placement="top"
                    >
                      <span className="inline-block">
                        <Button
                          variant="none"
                          onClick={() => {
                            if (coordinatorId) onDeleteClick(coordinatorId);
                          }}
                          className={tableActionDeleteButtonClass}
                          icon={
                            <Icon
                              name="delete"
                              className="icon-wrapper w-18px h-18px"
                            />
                          }
                        />
                      </span>
                    </Tooltip>
                  )}
                </div>
              );
            },
            enableSorting: false
          } as ColumnDef<Partial<CareCoordinatorDTO>>
        ]
      : [])
  ];

  return {
    columns,
    data: rows,
    total: listResponse?.total || 0,
    pageIndex,
    pageSize,
    setPageSize,
    handleSearchChange,
    sorting,
    setSorting,
    onSortingChange,
    isLoading,
    searchQuery,
    setPageIndex
  };
};

export default useCareCoordinatorManagement;

export const useTypeFilterState = () => {
  const [typeFilter, setTypeFilter] = useState<CoordinatorType | 'all'>('all');
  return { typeFilter, setTypeFilter };
};
