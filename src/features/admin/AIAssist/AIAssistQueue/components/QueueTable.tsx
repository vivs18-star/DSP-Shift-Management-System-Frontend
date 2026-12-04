import { useMemo } from 'react';

import { formatDateTime12Hour } from '@helper/dateUtils';
import Button from '@lib/Common/Button';
import { Icon } from '@lib/Common/Icon';
import { ColumnDef } from '@tanstack/react-table';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

import {
  getConfidenceLabel,
  getSuggestionStatusLabel
} from '../../utils/aiAssistDisplay';

import type { QueueItem } from '../../types';

const statusStyles: Record<string, string> = {
  'Awaiting Review': 'bg-orange-100 text-orange-800',
  Unresolved: 'bg-red-100 text-red-800',
  'In Review': 'bg-blue-100 text-blue-800',
  Rejected: 'bg-gray-100 text-gray-800',
  Reviewed: 'bg-green-100 text-green-800',
  Dismissed: 'bg-gray-100 text-gray-800'
};

const confidenceStyles: Record<string, string> = {
  High: 'bg-green-100 text-green-800',
  Medium: 'bg-yellow-100 text-yellow-800',
  Low: 'bg-red-100 text-red-800'
};

export const useDocumentationQueueColumns = (
  onViewItem: (item: QueueItem) => void,
  onAssignItem: (item: QueueItem) => void,
  onEscalateItem: (item: QueueItem) => void
): ColumnDef<QueueItem>[] => {
  const { t } = useTranslation('aiAssist');

  return useMemo(
    () => [
      {
        accessorKey: 'shiftId',
        header: t('docColumns.shiftId'),
        cell: ({ getValue }) => (
          <span className="font-medium">{getValue() as string}</span>
        )
      },
      {
        accessorKey: 'client',
        header: t('docColumns.client')
      },
      {
        accessorKey: 'dsp',
        header: t('docColumns.dsp')
      },
      {
        accessorKey: 'suggestionStatus',
        header: t('docColumns.status'),
        cell: ({ getValue }) => {
          const raw = getValue() as string;
          return (
            <span
              className={clsx(
                'rounded-full px-2 py-1 text-xs',
                statusStyles[raw] ?? 'bg-muted text-muted-foreground'
              )}
            >
              {getSuggestionStatusLabel(raw)}
            </span>
          );
        }
      },
      {
        accessorKey: 'generatedAt',
        header: t('docColumns.generatedAt'),
        cell: ({ getValue }) => {
          const raw = getValue() as string;
          return raw ? formatDateTime12Hour(raw) : '—';
        }
      },
      {
        accessorKey: 'confidence',
        header: t('docColumns.confidence'),
        cell: ({ getValue }) => {
          const raw = getValue() as string;
          return (
            <span
              className={clsx(
                'rounded px-2 py-1 text-xs',
                confidenceStyles[raw] ?? 'bg-muted text-muted-foreground'
              )}
            >
              {getConfidenceLabel(raw)}
            </span>
          );
        }
      },
      {
        id: 'actions',
        header: t('docColumns.actions'),
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <Button
              variant="none"
              onClick={() => onViewItem(row.original)}
              className="rounded p-1! hover:bg-muted"
              tooltip={t('docColumns.review')}
              icon={<Icon name="eyeview" className="h-4 w-4 text-slate-500" />}
            />
            <Button
              variant="none"
              onClick={() => onAssignItem(row.original)}
              className="rounded p-1! hover:bg-muted"
              tooltip={t('docColumns.assign')}
              icon={<Icon name="adduser" className="h-4 w-4 text-slate-500" />}
            />
            <Button
              variant="none"
              onClick={() => onEscalateItem(row.original)}
              className="rounded p-1! hover:bg-muted"
              tooltip={t('docColumns.escalate')}
              icon={<Icon name="alert" className="h-4 w-4 text-orange-600" />}
            />
          </div>
        )
      }
    ],
    [onAssignItem, onEscalateItem, onViewItem, t]
  );
};

/** @deprecated Use useDocumentationQueueColumns */
export const useQueueColumns = useDocumentationQueueColumns;
