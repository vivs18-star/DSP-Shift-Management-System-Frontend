import { useGetGroupList } from '@api/group';
import { GroupDTO } from '@api/types/group.dto';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import { useTableManagement } from '@lib/Common/Table';
import Tooltip from '@lib/Common/Tooltip';
import { ColumnDef } from '@tanstack/react-table';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

type GroupsTableData = {
  data?: Partial<GroupDTO>[];
  total?: number;
  currentPage?: number | string;
  rows?: Partial<GroupDTO>[];
};

function readGroupRows(payload: unknown): GroupDTO[] {
  if (!payload || typeof payload !== 'object') return [];
  const p = payload as GroupsTableData;
  if (Array.isArray(p.rows)) return p.rows as GroupDTO[];
  if (Array.isArray(p.data)) return p.data as GroupDTO[];
  return [];
}

function readGroupTotal(payload: unknown, rows: GroupDTO[]): number {
  if (!payload || typeof payload !== 'object') return rows.length;
  const total = (payload as GroupsTableData).total;
  return typeof total === 'number' ? total : rows.length;
}

const useGroupsManagement = ({
  status,
  onEditClick,
  onDeleteClick
}: {
  status?: string;
  onEditClick?: (id: string) => void;
  onDeleteClick?: (id: string) => void;
}) => {
  const { t } = useTranslation('groups');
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
    GroupDTO[],
    object,
    ReturnType<typeof useGetGroupList>
  >({
    apiCall: (params: object) => useGetGroupList(params),
    initialQueryParams: {
      page: 1,
      sortColumn: 'createdAt',
      sortOrder: 'desc',
      limit: 10,
      status: status || undefined
    },
    defaultPageSize: 10
  });

  const data = readGroupRows(apiData?.data);
  const total = readGroupTotal(apiData?.data, data);
  const isLoading = apiData?.isLoading || false;

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
    setPageIndex(1);
  };

  const columns: ColumnDef<GroupDTO>[] = [
    {
      accessorKey: 'name',
      header: t('columns.groupName'),
      cell: ({ row }) => (
        <span className="text-sm font-medium text-foreground">
          {row.original.name}
        </span>
      )
    },
    {
      accessorKey: 'description',
      header: t('columns.description'),
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground max-w-xs truncate block">
          {row.original.description || '—'}
        </span>
      )
    },
    {
      accessorKey: 'memberCount',
      header: t('columns.members'),
      cell: ({ row }) => {
        const count =
          row.original?.memberCount ?? row.original.members?.length ?? 0;
        return <span className="text-sm text-muted-foreground">{count}</span>;
      }
    },
    {
      accessorKey: 'status',
      header: t('columns.status'),
      cell: ({ row }) => (
        <span
          className={clsx(
            'text-11px font-bold px-2.5 py-1 rounded uppercase tracking-wider',
            row.original.status === 'active'
              ? 'bg-green-500/10 text-green-700 dark:text-green-400 border border-green-500/40'
              : 'bg-red-500/10 text-red-700 dark:text-red-400 border border-red-500/40'
          )}
        >
          {row.original.status === 'active'
            ? t('statusActive')
            : t('statusInactive')}
        </span>
      )
    },
    {
      id: 'actions',
      header: '',
      enableSorting: false,
      cell: ({ row }) => {
        if (!onEditClick && !onDeleteClick) return null;
        return (
          <div className="flex items-center justify-end gap-2">
            {onEditClick && (
              <Tooltip content={<>{t('tooltips.edit')}</>} placement="top">
                <span className="inline-block">
                  <Button
                    variant="none"
                    className="p-2! rounded-lg border border-border text-muted-foreground bg-card hover:bg-primary/10 transition-all"
                    onClick={() => onEditClick(row.original.id)}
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
            {onDeleteClick && (
              <Tooltip content={<>{t('tooltips.delete')}</>} placement="top">
                <span className="inline-block">
                  <Button
                    variant="none"
                    className="p-2! rounded-lg border border-red-500/40 text-red-500 dark:text-red-400 bg-transparent hover:bg-red-500/10 transition-all"
                    onClick={() => onDeleteClick(row.original.id)}
                    icon={<Icon name="close" className="w-4 h-4" />}
                  />
                </span>
              </Tooltip>
            )}
          </div>
        );
      }
    }
  ];

  return {
    columns,
    data,
    total,
    isLoading,
    handleSearchChange,
    searchQuery,
    pageIndex,
    pageSize,
    setPageIndex,
    setPageSize,
    onSortingChange,
    sorting,
    setSorting
  };
};

export default useGroupsManagement;
