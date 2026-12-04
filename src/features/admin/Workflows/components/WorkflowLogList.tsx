import { useMemo, useState } from 'react';

import { WorkflowLogDTO } from '@api/types/workflow.dto';
import Button from '@lib/Common/Button';
import DataNotFound from '@lib/Common/ErrorBoundary/DataNotFound';
import Icon from '@lib/Common/Icon';
import Table from '@lib/Common/Table';
import { ColumnDef, SortingState } from '@tanstack/react-table';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { formatDateTime } from '@/helper/dateUtils';

import { WorkflowLogStatusTab } from '../hooks/useWorkflowLogs';

function formatDuration(
  triggeredAt: string,
  completedAt: string | null | undefined
): string {
  if (!completedAt) return '—';
  const a = new Date(triggeredAt).getTime();
  const b = new Date(completedAt).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return '—';
  const ms = b - a;
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function truncateError(s: string | null | undefined, n: number): string {
  if (!s) return '—';
  return s.length <= n ? s : `${s.slice(0, n)}…`;
}

function statusLabel(status: string): string {
  return status.replace(/_/g, ' ');
}

function statusBadgeClass(status: string): string {
  return clsx(
    'px-3 py-1 rounded-full text-11px font-semibold leading-4 capitalize inline-block text-center min-w-[88px]',
    status === 'SUCCESS' &&
      'bg-green-100 border border-green-300 text-green-700 dark:text-green-400 dark:bg-green-900/40 dark:border-green-700 dark:text-green-400',
    status === 'FAILED' &&
      'bg-red-100 border border-red-300 text-red-700 dark:text-red-400 dark:bg-red-900/40 dark:border-red-700 dark:text-red-400',
    status === 'SKIPPED' &&
      'bg-amber-100 border border-amber-300 text-amber-800 dark:text-amber-300 dark:bg-amber-900/40 dark:border-amber-700 dark:text-amber-400',
    (status === 'SCHEDULED' || status === 'WAITING') &&
      'bg-blue-100 border border-blue-300 text-blue-700 dark:text-blue-400 dark:bg-blue-900/40 dark:border-blue-700 dark:text-blue-400'
  );
}

type Props = {
  rows: Partial<WorkflowLogDTO>[];
  total: number;
  page: number;
  pageSize: number;
  setPage: (p: number) => void;
  statusFilter: WorkflowLogStatusTab;
  setStatusFilter: (s: WorkflowLogStatusTab) => void;
  isLoading: boolean;
  onSelectLog: (log: WorkflowLogDTO) => void;
  onRetryRow: (log: WorkflowLogDTO) => void;
  canRetry: boolean;
};

const WorkflowLogList = ({
  rows,
  total,
  page,
  pageSize,
  setPage,
  statusFilter,
  setStatusFilter,
  isLoading,
  onSelectLog,
  onRetryRow,
  canRetry
}: Props) => {
  const { t } = useTranslation('workflows');
  const [sorting, setSorting] = useState<SortingState>([]);

  const statusTabs = useMemo(
    (): { key: WorkflowLogStatusTab; label: string }[] => [
      { key: 'all', label: t('logs.tabs.all') },
      { key: 'SUCCESS', label: t('logs.tabs.SUCCESS') },
      { key: 'FAILED', label: t('logs.tabs.FAILED') },
      { key: 'SKIPPED', label: t('logs.tabs.SKIPPED') },
      { key: 'SCHEDULED', label: t('logs.tabs.SCHEDULED') }
    ],
    [t]
  );

  const columns: ColumnDef<WorkflowLogDTO>[] = useMemo(
    () => [
      {
        accessorKey: 'triggeredAt',
        header: t('logs.columns.triggeredAt'),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-sm font-medium text-foreground">
            {formatDateTime(row.original.triggeredAt)}
          </span>
        )
      },
      {
        accessorKey: 'status',
        header: t('logs.columns.status'),
        enableSorting: false,
        cell: ({ row }) => {
          const val = row.original.status;
          return (
            <span className={statusBadgeClass(val)}>
              {t(`logs.tabs.${val}`, { defaultValue: statusLabel(val) })}
            </span>
          );
        }
      },
      {
        id: 'duration',
        header: t('logs.columns.duration'),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">
            {formatDuration(
              row.original.triggeredAt,
              row.original.completedAt ?? null
            )}
          </span>
        )
      },
      {
        accessorKey: 'errorMessage',
        header: t('logs.columns.error'),
        enableSorting: false,
        cell: ({ row }) => (
          <span
            className="text-sm text-muted-foreground max-w-[200px] inline-block truncate"
            title={row.original.errorMessage ?? undefined}
          >
            {truncateError(row.original.errorMessage, 48)}
          </span>
        )
      },
      {
        id: 'actions',
        header: '',
        enableSorting: false,
        cell: ({ row }) => {
          const log = row.original as WorkflowLogDTO;
          return (
            <div className="flex items-center justify-end gap-2">
              <Button
                variant="none"
                className="p-2! rounded-lg border border-border text-muted-foreground bg-card hover:bg-primary/10 transition-all"
                onClick={() => onSelectLog(log)}
                icon={
                  <Icon name="info" className="w-4 h-4 text-muted-foreground" />
                }
              />
              {canRetry && log.status === 'FAILED' && (
                <Button
                  variant="none"
                  className="p-2! rounded-lg border border-border text-muted-foreground bg-card hover:bg-primary/10 transition-all"
                  onClick={() => onRetryRow(log)}
                  icon={
                    <Icon
                      name="reset"
                      className="w-4 h-4 text-muted-foreground"
                    />
                  }
                />
              )}
            </div>
          );
        }
      }
    ],
    [canRetry, onRetryRow, onSelectLog, t]
  );

  const data = (rows ?? []) as WorkflowLogDTO[];

  return (
    <div className="flex flex-col gap-4 min-h-0 flex-1">
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {statusTabs.map((tab) => (
          <Button
            key={tab.key}
            variant="none"
            onClick={() => setStatusFilter(tab.key)}
            className={clsx(
              'px-3! py-1.5! rounded-lg! text-sm! font-medium transition-colors',
              statusFilter === tab.key
                ? 'bg-primarylight text-white'
                : 'bg-muted text-muted-foreground hover:bg-muted'
            )}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        {!isLoading && data.length === 0 ? (
          <div className="py-8">
            <DataNotFound />
            <p className="text-center text-sm text-muted-foreground mt-2">
              {t('logs.empty')}
            </p>
          </div>
        ) : (
          <Table
            className="w-full"
            data={data}
            columns={columns}
            totalCount={total}
            pageIndex={page}
            pageSize={pageSize}
            sorting={sorting}
            setSorting={setSorting}
            isLoading={isLoading}
            onPageChange={setPage}
            onPageSizeChange={() => {}}
            skeletonCount={pageSize}
          />
        )}
      </div>
    </div>
  );
};

export default WorkflowLogList;
