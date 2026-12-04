import { useEffect, useMemo, useState } from 'react';

import { useGetEmailAlertDeliveryLogs } from '@api/emailAlert';
import Button from '@lib/Common/Button';
import DataNotFound from '@lib/Common/ErrorBoundary/DataNotFound';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import Table from '@lib/Common/Table';
import Tooltip from '@lib/Common/Tooltip';
import { ColumnDef, SortingState } from '@tanstack/react-table';
import clsx from 'clsx';

import { formatDateTime } from '@/helper/dateUtils';

import type { EmailAlertDeliveryLogDTO } from '@api/types/emailAlert.dto';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  alertConfigId: string | null;
  alertName: string;
};

type DeliveryStatusTab = 'all' | 'SENT' | 'FAILED' | 'SKIPPED' | 'PENDING';

const STATUS_TABS: { key: DeliveryStatusTab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'SENT', label: 'Sent' },
  { key: 'FAILED', label: 'Failed' },
  { key: 'SKIPPED', label: 'Skipped' },
  { key: 'PENDING', label: 'Pending' }
];

function statusLabel(status: string): string {
  if (status === 'SENT') return 'Success';
  return status.charAt(0).toUpperCase() + status.slice(1).toLowerCase();
}

function statusBadgeClass(status: string): string {
  return clsx(
    'px-3 py-1 rounded-full text-11px font-semibold leading-4 capitalize inline-block text-center min-w-[88px]',
    status === 'SENT' &&
      'bg-green-100 border border-green-300 text-green-700 dark:text-green-400 dark:bg-green-900/40 dark:border-green-700',
    status === 'FAILED' &&
      'bg-red-100 border border-red-300 text-red-700 dark:text-red-400 dark:bg-red-900/40 dark:border-red-700',
    status === 'SKIPPED' &&
      'bg-amber-100 border border-amber-300 text-amber-800 dark:text-amber-300 dark:bg-amber-900/40 dark:border-amber-700',
    status === 'PENDING' &&
      'bg-blue-100 border border-blue-300 text-blue-700 dark:text-blue-400 dark:bg-blue-900/40 dark:border-blue-700'
  );
}

function formatDuration(
  createdAt: string,
  sentAt: string | null | undefined
): string {
  if (!sentAt) return '—';
  const a = new Date(createdAt).getTime();
  const b = new Date(sentAt).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return '—';
  const ms = b - a;
  if (ms <= 0) return '0ms';
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function truncateError(s: string | null | undefined, n: number): string {
  if (!s) return '—';
  return s.length <= n ? s : `${s.slice(0, n)}…`;
}

const EmailAlertHistoryModal = ({
  isOpen,
  onClose,
  alertConfigId,
  alertName
}: Props) => {
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<DeliveryStatusTab>('all');

  // Reset states on open/close or config ID change
  useEffect(() => {
    if (isOpen) {
      setPageIndex(1);
      setSearch('');
      setStatusFilter('all');
      setSorting([]);
    }
  }, [isOpen, alertConfigId]);

  const params = useMemo(
    () => ({
      page: pageIndex,
      limit: pageSize,
      search: search.trim(),
      sortColumn: sorting[0]?.id ?? 'createdAt',
      sortOrder: sorting[0] ? (sorting[0].desc ? 'DESC' : 'ASC') : 'DESC',
      ...(statusFilter !== 'all' ? { status: statusFilter } : {})
    }),
    [pageIndex, pageSize, search, sorting, statusFilter]
  );

  const { data, isLoading } = useGetEmailAlertDeliveryLogs(
    alertConfigId ?? '',
    params,
    Boolean(isOpen && alertConfigId)
  );

  // Parse delivery logs response
  const rows = useMemo(() => {
    const payload = data as {
      data?: EmailAlertDeliveryLogDTO[];
    };
    return payload?.data ?? [];
  }, [data]);

  const total = useMemo(() => {
    const payload = data as {
      total?: number;
    };
    return payload?.total ?? 0;
  }, [data]);

  useEffect(() => {
    if (total <= 0) return;
    const maxPage = Math.max(1, Math.ceil(total / pageSize));
    if (pageIndex > maxPage) {
      setPageIndex(maxPage);
    }
  }, [total, pageSize, pageIndex]);

  const handleSortingChange = (nextSorting: SortingState) => {
    setSorting(nextSorting);
    setPageIndex(1);
  };

  const columns = useMemo<ColumnDef<EmailAlertDeliveryLogDTO>[]>(
    () => [
      {
        accessorKey: 'createdAt',
        header: 'Triggered at',
        enableSorting: true,
        cell: ({ row }) => (
          <span className="text-sm font-medium text-foreground">
            {formatDateTime(row.original.createdAt)}
          </span>
        )
      },
      {
        accessorKey: 'email',
        header: 'Recipient',
        enableSorting: true,
        cell: ({ row }) => {
          const user = row.original.user;
          const fullName = user
            ? `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim()
            : '';
          return (
            <div className="flex flex-col">
              {fullName ? (
                <>
                  <span className="text-sm font-semibold text-foreground">
                    {fullName}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {row.original.email}
                  </span>
                </>
              ) : (
                <span className="text-sm text-foreground">
                  {row.original.email}
                </span>
              )}
            </div>
          );
        }
      },
      {
        accessorKey: 'status',
        header: 'Status',
        enableSorting: true,
        cell: ({ row }) => {
          const val = row.original.status;
          return (
            <span className={statusBadgeClass(val)}>{statusLabel(val)}</span>
          );
        }
      },
      {
        id: 'duration',
        header: 'Duration',
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">
            {formatDuration(row.original.createdAt, row.original.sentAt)}
          </span>
        )
      },
      {
        accessorKey: 'errorMessage',
        header: 'Error',
        enableSorting: true,
        cell: ({ row }) => {
          const errorMsg = row.original.errorMessage;
          if (!errorMsg)
            return <span className="text-sm text-muted-foreground">—</span>;
          return (
            <Tooltip
              content={
                <span className="block max-w-72 whitespace-normal leading-normal">
                  {errorMsg}
                </span>
              }
              placement="top"
            >
              <span className="text-sm text-red cursor-help max-w-[200px] inline-block truncate">
                {truncateError(errorMsg, 48)}
              </span>
            </Tooltip>
          );
        }
      }
    ],
    []
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      width="xl"
      className="h-[min(80vh,750px)]"
      title={
        <span>
          Execution history
          {alertName ? (
            <span className="text-muted-foreground font-normal">
              {' '}
              — {alertName}
            </span>
          ) : null}
        </span>
      }
      contentClassName="min-h-0 flex flex-col overflow-hidden gap-4 p-6"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          {STATUS_TABS.map((tab) => (
            <Button
              key={tab.key}
              variant="none"
              onClick={() => {
                setStatusFilter(tab.key);
                setPageIndex(1);
              }}
              className={clsx(
                'px-3! py-1.5! rounded-lg! text-sm! font-medium transition-colors cursor-pointer',
                statusFilter === tab.key
                  ? 'bg-primarylight text-white'
                  : 'bg-muted text-muted-foreground hover:bg-muted'
              )}
            >
              {tab.label}
            </Button>
          ))}
        </div>

        <InputField
          type="text"
          placeholder="Search by recipient"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPageIndex(1);
          }}
          parentClassName="md:w-64"
          icon="search"
          iconFirst
        />
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        {!isLoading && total === 0 ? (
          <div className="py-12">
            <DataNotFound />
            <p className="text-center text-sm text-muted-foreground mt-2">
              No delivery logs yet for this email alert.
            </p>
          </div>
        ) : (
          <Table
            className="w-full"
            data={rows}
            columns={columns}
            totalCount={total}
            pageIndex={pageIndex}
            pageSize={pageSize}
            sorting={sorting}
            setSorting={setSorting}
            onSortingChange={handleSortingChange}
            onPageChange={setPageIndex}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPageIndex(1);
            }}
            isLoading={isLoading}
            skeletonCount={pageSize}
          />
        )}
      </div>
    </Modal>
  );
};

export default EmailAlertHistoryModal;
