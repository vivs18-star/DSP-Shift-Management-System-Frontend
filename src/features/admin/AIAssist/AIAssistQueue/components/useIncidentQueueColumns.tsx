import { useMemo } from 'react';

import { formatDateTime12Hour } from '@helper/dateUtils';
import Button from '@lib/Common/Button';
import { Icon } from '@lib/Common/Icon';
import { ColumnDef } from '@tanstack/react-table';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

import { IncidentSeverityBadge } from '../../components/IncidentSeverityBadge';
import { getSuggestionStatusLabel } from '../../utils/aiAssistDisplay';

import type { QueueItem } from '../../types';

const incidentStatusStyles: Record<string, string> = {
  'Awaiting Review': 'bg-orange-100 text-orange-800',
  'In Review': 'bg-blue-100 text-blue-800',
  Reviewed: 'bg-green-100 text-green-800',
  Dismissed: 'bg-gray-100 text-gray-800'
};

function truncateText(text: string, maxLength = 80): string {
  const plain = text.replace(/<[^>]*>/g, '').trim();
  if (plain.length <= maxLength) return plain;
  return `${plain.slice(0, maxLength)}…`;
}

export const useIncidentQueueColumns = (
  onViewItem: (item: QueueItem) => void
): ColumnDef<QueueItem>[] => {
  const { t } = useTranslation('aiAssist');

  return useMemo(
    () => [
      {
        accessorKey: 'client',
        header: t('incidentColumns.client')
      },
      {
        accessorKey: 'dsp',
        header: t('incidentColumns.dsp')
      },
      {
        accessorKey: 'generatedAt',
        header: t('incidentColumns.shiftDateTime'),
        cell: ({ getValue }) => {
          const raw = getValue() as string;
          return raw ? formatDateTime12Hour(raw) : '—';
        }
      },
      {
        accessorKey: 'incidentSeverity',
        header: t('incidentColumns.severity'),
        cell: ({ row }) => (
          <IncidentSeverityBadge severity={row.original.incidentSeverity} />
        )
      },
      {
        accessorKey: 'incidentTypes',
        header: t('incidentColumns.incidentType'),
        cell: ({ row }) => {
          const types = row.original.incidentTypes ?? [];
          if (types.length === 0) {
            return <span className="text-xs text-muted-foreground">—</span>;
          }
          return (
            <div className="flex flex-wrap gap-1">
              {types.map((type) => (
                <span
                  key={type}
                  className="rounded bg-purple-100 px-2 py-0.5 text-xs text-purple-800 dark:bg-purple-950/40 dark:text-purple-300"
                >
                  {type}
                </span>
              ))}
            </div>
          );
        }
      },
      {
        accessorKey: 'aiSuggestion',
        header: t('incidentColumns.summary'),
        cell: ({ getValue }) => (
          <span
            className="text-sm text-foreground"
            title={getValue() as string}
          >
            {truncateText(getValue() as string)}
          </span>
        )
      },
      {
        accessorKey: 'suggestionStatus',
        header: t('incidentColumns.status'),
        cell: ({ getValue }) => {
          const raw = getValue() as string;
          return (
            <span
              className={clsx(
                'rounded-full px-2 py-1 text-xs',
                incidentStatusStyles[raw] ?? 'bg-muted text-muted-foreground'
              )}
            >
              {getSuggestionStatusLabel(raw)}
            </span>
          );
        }
      },
      {
        id: 'actions',
        header: t('incidentColumns.actions'),
        cell: ({ row }) => (
          <Button
            variant="none"
            onClick={() => onViewItem(row.original)}
            className="rounded p-1! hover:bg-muted"
            tooltip={t('incidentColumns.review')}
            icon={<Icon name="eyeview" className="h-4 w-4 text-slate-500" />}
          />
        )
      }
    ],
    [onViewItem, t]
  );
};
