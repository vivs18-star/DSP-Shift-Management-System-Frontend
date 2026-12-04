import { useTranslation } from 'react-i18next';

import { formatDateTime12Hour } from '@/helper/dateUtils';

import { recordTypeBadgeProps } from './fileBadges';

import type { FileRecordBucketDTO } from '@api/types/file.dto';

type FileRecordGridProps = {
  records: FileRecordBucketDTO[];
  isLoading: boolean;
  emptyLabel: string;
  onOpen: (record: FileRecordBucketDTO) => void;
};

const FileRecordGrid = ({
  records,
  isLoading,
  emptyLabel,
  onOpen
}: FileRecordGridProps) => {
  const { t } = useTranslation('files');

  if (isLoading && records.length === 0) {
    return <p className="text-sm text-Gray-400">{t('buckets.loading')}</p>;
  }

  if (records.length === 0) {
    return <p className="text-sm text-Gray-400">{emptyLabel}</p>;
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {records.map((record) => {
        const typeLabel = t(`buckets.typeShort.${record.relatedEntityType}`, {
          defaultValue: record.roleLabel
        });
        const key = `${record.relatedEntityType}:${record.relatedEntityId}:${record.systemRecordName ?? ''}`;
        return (
          <button
            key={key}
            type="button"
            onClick={() => onOpen(record)}
            className="text-left bg-card border border-border rounded-20px p-4 transition hover:shadow-sm hover:border-teal-200 cursor-pointer"
          >
            <div className="font-medium text-foreground truncate">
              {t('buckets.recordTitle', { name: record.displayName })}
            </div>
            <span className={recordTypeBadgeProps(record.roleLabel)}>
              {typeLabel}
            </span>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-Gray-400">
              <span>
                {record.fileCount === 1
                  ? t('buckets.fileCountOne')
                  : t('buckets.fileCount', { count: record.fileCount })}
              </span>
              {record.lastUpdatedAt ? (
                <span>
                  {t('buckets.updated', {
                    date: formatDateTime12Hour(record.lastUpdatedAt)
                  })}
                </span>
              ) : null}
              {record.matchedBy === 'file' ? (
                <span>{t('buckets.filenameMatch')}</span>
              ) : null}
            </div>
          </button>
        );
      })}
    </div>
  );
};

export default FileRecordGrid;
