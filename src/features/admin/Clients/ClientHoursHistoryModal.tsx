import { useEffect, useMemo, useState } from 'react';

import { useGetClientHoursHistory } from '@api/patient';
import {
  PatientHoursAdjustmentRow,
  PatientHoursHistoryResponse
} from '@api/types/patient.admin.dto';
import Button from '@lib/Common/Button';
import DataNotFound from '@lib/Common/ErrorBoundary/DataNotFound';
import SectionLoader from '@lib/Common/Loader/Spinner';
import Modal from '@lib/Common/Modal';
import Table from '@lib/Common/Table';
import { ColumnDef, SortingState } from '@tanstack/react-table';
import clsx from 'clsx';

import {
  ADJUSTMENT_TYPE_LABELS,
  formatActorName,
  formatActorSubline,
  formatHours,
  formatHoursDate,
  normalizeHistoryRow
} from './clientHoursHistory.constants';

type ClientHoursHistoryModalProps = {
  isOpen: boolean;
  onClose: () => void;
  clientId: string;
  clientName?: string;
  month?: string;
};

function asHoursHistory(
  value: unknown
): PatientHoursHistoryResponse | undefined {
  if (!value || typeof value !== 'object') return undefined;
  if (!('rows' in value) || !Array.isArray(value.rows)) return undefined;
  return value as PatientHoursHistoryResponse;
}

const ClientHoursHistoryModal = ({
  isOpen,
  onClose,
  clientId,
  clientName,
  month
}: ClientHoursHistoryModalProps) => {
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sorting, setSorting] = useState<SortingState>([]);

  useEffect(() => {
    if (isOpen) {
      setPageIndex(1);
    }
  }, [isOpen, clientId]);

  const {
    data: historyRaw,
    isLoading,
    isError,
    refetch
  } = useGetClientHoursHistory(
    clientId,
    pageIndex,
    month,
    isOpen && Boolean(clientId)
  );

  const historyData = asHoursHistory(historyRaw);

  const rows: PatientHoursAdjustmentRow[] = useMemo(
    () => (historyData?.rows ?? []).map((row) => normalizeHistoryRow(row)),
    [historyData?.rows]
  );

  const total = historyData?.total ?? 0;

  const title = clientName?.trim()
    ? `Allocation adjustment log — ${clientName.trim()}${month ? ` (${month})` : ''}`
    : `Allocation adjustment log${month ? ` (${month})` : ''}`;

  const columns = useMemo<ColumnDef<PatientHoursAdjustmentRow>[]>(
    () => [
      {
        accessorKey: 'createdAt',
        header: 'Date',
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-sm text-foreground whitespace-nowrap">
            {formatHoursDate(row.original.createdAt)}
          </span>
        )
      },
      {
        id: 'actor',
        header: 'By (DSP / user)',
        enableSorting: false,
        cell: ({ row }) => {
          const actorSubline = formatActorSubline(row.original);
          return (
            <div className="flex flex-col min-w-[120px] max-w-[200px]">
              <span className="text-sm font-semibold text-foreground">
                {formatActorName(row.original)}
              </span>
              {actorSubline && (
                <span className="text-xs text-muted-foreground truncate">
                  {actorSubline}
                </span>
              )}
            </div>
          );
        }
      },
      {
        accessorKey: 'adjustmentType',
        header: 'Type',
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-sm text-foreground whitespace-nowrap">
            {ADJUSTMENT_TYPE_LABELS[row.original.adjustmentType] ??
              row.original.adjustmentType}
          </span>
        )
      },
      {
        accessorKey: 'hoursDelta',
        header: 'Change (hrs)',
        enableSorting: false,
        cell: ({ row }) => {
          const delta = Number(row.original.hoursDelta);
          return (
            <span
              className={clsx(
                'text-sm font-medium tabular-nums',
                delta < 0 && 'text-red',
                delta > 0 && 'text-greendark'
              )}
            >
              {delta >= 0 ? '+' : ''}
              {formatHours(row.original.hoursDelta)}
            </span>
          );
        }
      },
      {
        accessorKey: 'balanceBefore',
        header: 'Before',
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-sm text-foreground tabular-nums">
            {formatHours(row.original.balanceBefore)}
          </span>
        )
      },
      {
        accessorKey: 'balanceAfter',
        header: 'After',
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-sm text-foreground tabular-nums">
            {formatHours(row.original.balanceAfter)}
          </span>
        )
      },
      {
        accessorKey: 'note',
        header: 'Note',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="text-sm text-muted-foreground whitespace-normal">
            <span className="line-clamp-2" title={row.original.note ?? ''}>
              {row.original.note || '—'}
            </span>
            {row.original.visitId && (
              <span
                className="block text-xs text-muted-foreground/80 mt-0.5 font-mono whitespace-normal break-all"
                title={row.original.visitId}
              >
                Shift: {row.original.visitId}…
              </span>
            )}
          </div>
        )
      }
    ],
    []
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      width="2xl"
      id="client-form-root"
      className=""
      contentClassName="min-h-0 flex flex-col overflow-hidden gap-4 p-4 sm:p-6"
      footerClassName="shrink-0 bg-card"
    >
      <p className="text-sm text-muted-foreground shrink-0">
        Every change to this client&apos;s available allocation: who made it,
        when, and the balance before and after.
      </p>

      {isError ? (
        <div className="py-8 text-center space-y-3">
          <p className="text-sm text-red">
            Could not load allocation history. Check that your role has Client
            Hours → View permission.
          </p>
          <Button type="button" variant="filled" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : isLoading && rows.length === 0 ? (
        <div className="relative min-h-[200px]">
          <SectionLoader className="bg-card/90" />
        </div>
      ) : !isLoading && rows.length === 0 ? (
        <div className="py-12">
          <DataNotFound />
          <p className="text-center text-sm text-muted-foreground mt-2">
            No allocation adjustments recorded yet.
          </p>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto">
          <Table
            className="w-full"
            data={rows}
            columns={columns}
            totalCount={total}
            pageIndex={pageIndex}
            pageSize={pageSize}
            sorting={sorting}
            setSorting={setSorting}
            onPageChange={setPageIndex}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPageIndex(1);
            }}
            isLoading={isLoading}
            skeletonCount={pageSize}
          />
        </div>
      )}
    </Modal>
  );
};

export default ClientHoursHistoryModal;
