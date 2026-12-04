import { useCallback, useMemo, useState } from 'react';

import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import { ColumnDef, SortingState } from '@tanstack/react-table';
import { useTranslation } from 'react-i18next';

import { formatFileSize } from '@/helper';
import { formatDateTime12Hour } from '@/helper/dateUtils';

import { documentTypeBadgeProps, recordTypeBadgeProps } from '../fileBadges';

import type { FileListRowDTO } from '@api/types/file.dto';

const useFilesManager = (onViewFile: (row: FileListRowDTO) => void) => {
  const { t } = useTranslation('files');
  const [sorting, setSorting] = useState<SortingState>([]);

  const columns: ColumnDef<FileListRowDTO>[] = useMemo(
    () => [
      {
        accessorKey: 'originalFilename',
        header: t('columns.fileName'),
        enableSorting: false,
        cell: (info) => {
          const row = info.row.original;
          const isImage =
            row.mimeType?.startsWith('image/') ||
            /\.(jpe?g|png|gif|webp)$/i.test(row.originalFilename);
          return (
            <div className="flex items-center gap-3 min-w-[200px] max-w-[320px]">
              <div className="w-10 h-10 bg-muted rounded-lg flex items-center justify-center shrink-0">
                <Icon
                  name={isImage ? 'gallery' : 'doc'}
                  className="icon-wrapper w-5 h-5 text-muted-foreground opacity-70"
                />
              </div>
              <div className="min-w-0">
                <div className="font-medium text-muted-foreground truncate">
                  {row.originalFilename}
                </div>
                <div className="text-xs text-Gray-400">
                  {formatFileSize(row.byteSize)}
                </div>
              </div>
            </div>
          );
        }
      },
      {
        accessorKey: 'documentType',
        header: t('columns.documentType'),
        enableSorting: false,
        cell: (info) => {
          const v = info.getValue() as string | null;
          return (
            <span className={documentTypeBadgeProps(v)}>
              {v?.trim() || t('columns.other')}
            </span>
          );
        }
      },
      {
        id: 'related',
        header: t('columns.relatedRecord'),
        enableSorting: false,
        cell: (info) => {
          const row = info.row.original;
          return (
            <div className="min-w-[140px]">
              <div className="text-sm font-medium text-muted-foreground">
                {row.relatedDisplayName}
              </div>
              <span className={recordTypeBadgeProps(row.relatedRoleLabel)}>
                {row.relatedRoleLabel}
              </span>
            </div>
          );
        }
      },
      {
        accessorKey: 'versionLabel',
        header: t('columns.version'),
        enableSorting: false,
        cell: (info) => (
          <span className="text-sm font-mono text-Gray-400">
            {(info.getValue() as string) || '—'}
          </span>
        )
      },
      {
        id: 'tags',
        header: t('columns.tags'),
        enableSorting: false,
        cell: (info) => {
          const tags = info.row.original.tags ?? [];
          if (tags.length === 0) {
            return <span className="text-sm text-Gray-400">—</span>;
          }
          return (
            <div className="flex flex-wrap gap-1 max-w-[200px]">
              {tags.slice(0, 4).map((t, i) => (
                <span
                  key={`${t}-${i}`}
                  className="inline-block truncate max-w-[88px] px-1.5 py-0.5 rounded text-[10px] font-medium bg-muted text-muted-foreground border border-border"
                  title={t}
                >
                  {t}
                </span>
              ))}
              {tags.length > 4 ? (
                <span className="text-[10px] text-Gray-400 self-center">
                  +{tags.length - 4}
                </span>
              ) : null}
            </div>
          );
        }
      },
      {
        accessorKey: 'uploadedByName',
        header: t('columns.uploadedBy'),
        enableSorting: false,
        cell: (info) => (
          <span className="text-muted-foreground">
            {(info.getValue() as string) || '—'}
          </span>
        )
      },
      {
        accessorKey: 'updatedAt',
        header: t('columns.modifiedDate'),
        enableSorting: false,
        cell: (info) => (
          <span className="whitespace-nowrap text-Gray-400 text-sm">
            {formatDateTime12Hour(info.getValue() as string)}
          </span>
        )
      },
      {
        id: 'actions',
        header: t('columns.actions'),
        enableSorting: false,
        meta: { cellClassName: 'text-right' },
        cell: ({ row }) => (
          <div
            className="flex justify-end"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              variant="none"
              title={t('columns.view')}
              icon={<Icon name="doc" className="icon-wrapper w-4 h-4" />}
              isIconFirst
              className="text-teal-700 dark:text-teal-300 font-medium text-sm hover:bg-teal-50 dark:hover:bg-teal-500/10 rounded-md px-3 py-1.5 cursor-pointer"
              onClick={() => onViewFile(row.original)}
            />
          </div>
        )
      }
    ],
    [onViewFile, t]
  );

  const onSortingChange = useCallback(() => {
    /* Backend list is ordered by updated_at DESC; column sort not wired yet */
  }, []);

  return {
    columns,
    sorting,
    setSorting,
    onSortingChange
  };
};

export default useFilesManager;
