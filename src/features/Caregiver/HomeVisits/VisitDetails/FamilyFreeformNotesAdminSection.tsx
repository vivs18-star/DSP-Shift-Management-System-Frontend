import { useMemo, useState } from 'react';

import { visitRepository } from '@api/repositories';
import { formatDateTime12Hour } from '@helper/dateUtils';
import Table from '@lib/Common/Table';
import Tooltip from '@lib/Common/Tooltip';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import type { FamilyShiftFreeformNote } from '@api/repositories/familyPortal';
import type { ColumnDef, SortingState } from '@tanstack/react-table';

type FamilyFreeformNotesAdminSectionProps = {
  visitId: string;
};

const NOTE_PREVIEW_MAX_LENGTH = 80;

function truncateNotePreview(
  content: string,
  maxLength = NOTE_PREVIEW_MAX_LENGTH
) {
  if (content.length <= maxLength) return content;
  return `${content.slice(0, maxLength)}…`;
}

function NoteContentCell({ content }: { content: string }) {
  const preview = truncateNotePreview(content);
  const showTooltip = content.length > NOTE_PREVIEW_MAX_LENGTH;

  if (!showTooltip) {
    return (
      <span className="block max-w-xs truncate text-foreground">{content}</span>
    );
  }

  return (
    <Tooltip
      content={
        <span className="block max-w-sm whitespace-pre-wrap break-words leading-normal">
          {content}
        </span>
      }
      placement="top"
      zIndex={10060}
    >
      <span className="block max-w-xs truncate cursor-help text-foreground">
        {preview}
      </span>
    </Tooltip>
  );
}

function getNoteTypeLabel(
  note: FamilyShiftFreeformNote,
  t: (key: string) => string
): string {
  if (note.noteScope === 'CHECKLIST') {
    return t('modals.completedShifts.familyFreeformNotes.checklistNote');
  }
  if (note.noteScope === 'ITEM' || note.shiftCarePlanItemId) {
    return (
      note.shiftCarePlanItemLabel ||
      t('modals.completedShifts.familyFreeformNotes.itemFallback')
    );
  }
  return t('modals.completedShifts.familyFreeformNotes.shiftNote');
}

export function FamilyFreeformNotesAdminSection({
  visitId
}: FamilyFreeformNotesAdminSectionProps) {
  const { t } = useTranslation('users');
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [sorting, setSorting] = useState<SortingState>([]);

  const { data, isLoading } = useQuery({
    queryKey: ['visit', visitId, 'family-freeform-notes', pageIndex, pageSize],
    queryFn: () =>
      visitRepository.getFamilyFreeformNotes(visitId, {
        page: pageIndex,
        limit: pageSize
      }),
    enabled: Boolean(visitId)
  });

  const notes = data?.notes ?? [];
  const totalCount = data?.total ?? 0;

  const columns = useMemo<ColumnDef<FamilyShiftFreeformNote>[]>(
    () => [
      {
        accessorKey: 'noteScope',
        header: t('modals.completedShifts.familyFreeformNotes.columns.type'),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="font-medium text-foreground">
            {getNoteTypeLabel(row.original, t)}
          </span>
        ),
        meta: { cellClassName: 'whitespace-normal min-w-[120px]' }
      },
      {
        accessorKey: 'authorName',
        header: t(
          'modals.completedShifts.familyFreeformNotes.columns.familyMember'
        ),
        enableSorting: false,
        cell: ({ row }) => row.original.authorName || '—'
      },
      {
        accessorKey: 'content',
        header: t('modals.completedShifts.familyFreeformNotes.columns.note'),
        enableSorting: false,
        cell: ({ row }) => <NoteContentCell content={row.original.content} />,
        meta: { cellClassName: 'min-w-[200px] max-w-xs' }
      },
      {
        accessorKey: 'updatedAt',
        header: t('modals.completedShifts.familyFreeformNotes.columns.updated'),
        enableSorting: false,
        cell: ({ row }) => formatDateTime12Hour(row.original.updatedAt)
      }
    ],
    [t]
  );

  return (
    <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
      <h5 className="text-13px sm:text-sm font-semibold text-foreground uppercase tracking-0.5px">
        {t('modals.completedShifts.familyFreeformNotes.title')}
      </h5>

      <Table
        id="family-freeform-notes-table"
        data={notes}
        columns={columns}
        isLoading={isLoading}
        totalCount={totalCount}
        pageIndex={pageIndex}
        pageSize={pageSize}
        sorting={sorting}
        setSorting={setSorting}
        onPageChange={setPageIndex}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPageIndex(1);
        }}
        skeletonCount={pageSize}
        parentClassName="!bg-transparent"
        className="!border-0 !rounded-xl"
        tableClassName="min-w-full"
      />
    </div>
  );
}
