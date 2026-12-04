import { useEffect, useMemo, useState } from 'react';

import { useGetClientRelationsCalls } from '@api/patient';
import Button from '@lib/Common/Button';
import DataNotFound from '@lib/Common/ErrorBoundary/DataNotFound';
import SectionLoader from '@lib/Common/Loader/Spinner';
import Modal from '@lib/Common/Modal';
import Table from '@lib/Common/Table';
import { ColumnDef, SortingState } from '@tanstack/react-table';
import { useTranslation } from 'react-i18next';

import {
  formatContactNotesDate,
  formatRecordedByName,
  normalizeContactNotesRow
} from './clientContactNotes.constants';

import type { ClientRelationsCallRow } from '@api/types/patient.admin.dto';

type ClientContactNotesHistoryModalProps = {
  isOpen: boolean;
  onClose: () => void;
  clientId: string;
  clientName?: string;
};

function asContactNotesHistory(value: unknown):
  | {
      rows: ClientRelationsCallRow[];
      total: number;
    }
  | undefined {
  if (!value || typeof value !== 'object') return undefined;
  if (!('rows' in value) || !Array.isArray(value.rows)) return undefined;
  return value as { rows: ClientRelationsCallRow[]; total: number };
}

const ClientContactNotesHistoryModal = ({
  isOpen,
  onClose,
  clientId,
  clientName
}: ClientContactNotesHistoryModalProps) => {
  const { t } = useTranslation('clients');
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
  } = useGetClientRelationsCalls(
    clientId,
    pageIndex,
    isOpen && Boolean(clientId)
  );

  const historyData = asContactNotesHistory(historyRaw);
  const rows = useMemo(
    () => (historyData?.rows ?? []).map((row) => normalizeContactNotesRow(row)),
    [historyData?.rows]
  );
  const total = historyData?.total ?? 0;

  const title = clientName?.trim()
    ? t('contactNotes.historyTitleWithClient', {
        clientName: clientName.trim()
      })
    : t('contactNotes.historyTitle');

  const columns = useMemo<ColumnDef<ClientRelationsCallRow>[]>(
    () => [
      {
        accessorKey: 'callDateTime',
        header: t('contactNotes.dateTime'),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-sm text-foreground whitespace-nowrap">
            {formatContactNotesDate(row.original.callDateTime)}
          </span>
        )
      },
      {
        accessorKey: 'notes',
        header: t('contactNotes.notes'),
        enableSorting: false,
        cell: ({ row }) => (
          <div className="text-sm text-muted-foreground whitespace-normal max-w-[240px]">
            <span className="line-clamp-3" title={row.original.notes ?? ''}>
              {row.original.notes || '—'}
            </span>
          </div>
        )
      },
      {
        accessorKey: 'concerns',
        header: t('contactNotes.concerns'),
        enableSorting: false,
        cell: ({ row }) => (
          <div className="text-sm text-muted-foreground whitespace-normal max-w-[240px]">
            <span className="line-clamp-3" title={row.original.concerns ?? ''}>
              {row.original.concerns || '—'}
            </span>
          </div>
        )
      },
      {
        id: 'recordedBy',
        header: t('contactNotes.recordedBy'),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-sm text-foreground whitespace-nowrap">
            {formatRecordedByName(row.original)}
          </span>
        )
      }
    ],
    [t]
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      width="2xl"
      contentClassName="min-h-0 flex flex-col overflow-hidden gap-4 p-4 sm:p-6"
      footerClassName="shrink-0 bg-card"
    >
      <p className="text-sm text-muted-foreground shrink-0">
        {t('contactNotes.historyDescription')}
      </p>

      {isError ? (
        <div className="py-8 text-center space-y-3">
          <p className="text-sm text-red">
            {t('contactNotes.historyLoadError')}
          </p>
          <Button type="button" variant="filled" onClick={() => void refetch()}>
            {t('contactNotes.retry')}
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
            {t('contactNotes.emptyHistory')}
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

export default ClientContactNotesHistoryModal;
