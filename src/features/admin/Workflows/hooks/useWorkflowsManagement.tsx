import { useMemo } from 'react';

import { WorkflowDTO } from '@api/types/workflow.dto';
import { useGetWorkflowList } from '@api/workflow';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import { useTableManagement } from '@lib/Common/Table';
import Tooltip from '@lib/Common/Tooltip';
import { ColumnDef } from '@tanstack/react-table';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { formatDateTime12Hour } from '@/helper/dateUtils';

import type { PaginatedData } from '@api/types';

function readWorkflowList(payload: unknown): {
  rows: WorkflowDTO[];
  total: number;
} {
  if (!payload || typeof payload !== 'object') {
    return { rows: [], total: 0 };
  }
  const page = payload as Partial<PaginatedData<WorkflowDTO>>;
  return {
    rows: Array.isArray(page.rows) ? (page.rows as WorkflowDTO[]) : [],
    total: typeof page.total === 'number' ? page.total : 0
  };
}

const useWorkflowsManagement = ({
  status,
  targetObject,
  triggerType,
  onEditClick,
  onDeleteClick,
  onLogsClick
}: {
  status?: string;
  targetObject?: string;
  triggerType?: string;
  onEditClick?: (id: string) => void;
  onDeleteClick?: (id: string) => void;
  onLogsClick?: (id: string, name: string) => void;
}) => {
  const { t } = useTranslation('workflows');

  const initialQueryParams = useMemo(
    () => ({
      page: 1,
      sortColumn: 'createdAt',
      sortOrder: 'desc',
      limit: 10,
      status: status || undefined,
      targetObject: targetObject || undefined,
      triggerType: triggerType || undefined
    }),
    [status, targetObject, triggerType]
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
  } = useTableManagement<WorkflowDTO[], object>({
    apiCall: (params: object) => useGetWorkflowList(params),
    initialQueryParams,
    defaultPageSize: 10
  });

  const { rows: data, total } = readWorkflowList(apiData?.data);
  const isLoading = apiData?.isLoading || false;

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
    setPageIndex(1);
  };

  const columns: ColumnDef<WorkflowDTO>[] = useMemo(
    () => [
      {
        accessorKey: 'name',
        header: t('columns.workflowName'),
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-foreground">
              {row.original.name}
            </span>
            {row.original.informationLeavingOrg && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-10px font-semibold text-amber-700 dark:text-amber-400 border border-amber-500/30">
                {t('badge.informationLeavingOrg')}
              </span>
            )}
          </div>
        )
      },
      {
        accessorKey: 'targetObject',
        header: t('columns.targetObject'),
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">
            {t(`targets.${row.original.targetObject}`, {
              defaultValue: row.original.targetObject ?? '—'
            })}
          </span>
        )
      },
      {
        accessorKey: 'triggerType',
        header: t('columns.triggerType'),
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">
            {t(`triggers.${row.original.triggerType}`, {
              defaultValue: row.original.triggerType ?? '—'
            })}
          </span>
        )
      },
      {
        accessorKey: 'status',
        header: t('columns.status'),
        cell: ({ row }) => (
          <span
            className={clsx(
              'text-11px font-bold px-2.5 py-1 rounded uppercase tracking-wider',
              row.original.status === 'ACTIVE'
                ? 'bg-green-500/10 text-green-700 dark:text-green-400 border border-green-500/40'
                : row.original.status === 'DRAFT'
                  ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/40'
                  : row.original.status === 'INACTIVE'
                    ? 'bg-muted text-muted-foreground border border-border'
                    : 'bg-red-500/10 text-red-700 dark:text-red-400 border border-red-500/40'
            )}
          >
            {t(`status.${row.original.status}`, {
              defaultValue: row.original.status
            })}
          </span>
        )
      },
      {
        accessorKey: 'updatedAt',
        header: t('columns.lastModified'),
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground whitespace-nowrap">
            {row.original.updatedAt
              ? formatDateTime12Hour(row.original.updatedAt)
              : '—'}
          </span>
        )
      },
      {
        id: 'actions',
        header: () => <div className="text-center">{t('columns.actions')}</div>,

        enableSorting: false,
        cell: ({ row }) => {
          if (!onEditClick && !onDeleteClick && !onLogsClick) return null;
          return (
            <div className="flex items-center justify-end gap-2">
              {onEditClick && (
                <Tooltip
                  content={<>{t('tooltips.editWorkflow')}</>}
                  placement="top"
                >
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
              {onLogsClick &&
                (row.original.status === 'ACTIVE' ||
                  row.original.status === 'INACTIVE') && (
                  <Tooltip
                    content={<>{t('tooltips.executionHistory')}</>}
                    placement="top"
                  >
                    <span className="inline-block">
                      <Button
                        variant="none"
                        tooltip={t('tooltips.executionHistory')}
                        aria-label={t('tooltips.executionHistory')}
                        className="inline-flex cursor-pointer items-center justify-center p-2! rounded-lg border border-border text-muted-foreground bg-card hover:bg-primary/10 transition-all"
                        onClick={() =>
                          onLogsClick(row.original.id, row.original.name ?? '')
                        }
                      >
                        <Icon
                          name="timer"
                          className="w-4 h-4 text-muted-foreground"
                        />
                      </Button>
                    </span>
                  </Tooltip>
                )}
              {onDeleteClick && (
                <Tooltip
                  content={<>{t('tooltips.deleteWorkflow')}</>}
                  placement="top"
                >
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
    ],
    [onDeleteClick, onEditClick, onLogsClick, t]
  );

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

export default useWorkflowsManagement;
