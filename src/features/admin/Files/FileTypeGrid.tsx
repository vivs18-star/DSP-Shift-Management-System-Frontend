import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import type { FileTypeBucketDTO } from '@api/types/file.dto';

const cardClass: Record<string, string> = {
  PATIENT:
    'bg-green-50 dark:bg-green-900/40 border-green-100 dark:border-green-800',
  DSP: 'bg-purple-50 dark:bg-purple-900/40 border-purple-100 dark:border-purple-800',
  CARE_COORDINATOR:
    'bg-orange-50 dark:bg-orange-900/40 border-orange-100 dark:border-orange-800',
  SYSTEM: 'bg-blue-50 dark:bg-blue-900/40 border-blue-100 dark:border-blue-800',
  TRAINING_CONTENT:
    'bg-teal-50 dark:bg-teal-900/40 border-teal-100 dark:border-teal-800',
  SHIFT:
    'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-700',
  USER: 'bg-Gray-50 dark:bg-muted border-border',
  FORM_SUBMISSION:
    'bg-indigo-50 dark:bg-indigo-900/40 border-indigo-100 dark:border-indigo-800'
};

const countClass: Record<string, string> = {
  PATIENT: 'text-green-800 dark:text-green-300',
  DSP: 'text-purple-800 dark:text-purple-300',
  CARE_COORDINATOR: 'text-orange-800 dark:text-orange-300',
  SYSTEM: 'text-blue-800 dark:text-blue-300',
  TRAINING_CONTENT: 'text-teal-800 dark:text-teal-300',
  SHIFT: 'text-slate-800 dark:text-slate-200',
  USER: 'text-foreground',
  FORM_SUBMISSION: 'text-indigo-800 dark:text-indigo-300'
};

type FileTypeGridProps = {
  buckets: FileTypeBucketDTO[];
  isLoading: boolean;
  onOpen: (relatedEntityType: string) => void;
};

const FileTypeGrid = ({ buckets, isLoading, onOpen }: FileTypeGridProps) => {
  const { t } = useTranslation('files');

  if (isLoading && buckets.length === 0) {
    return <p className="text-sm text-Gray-400">{t('buckets.loading')}</p>;
  }

  if (buckets.length === 0) {
    return <p className="text-sm text-Gray-400">{t('buckets.emptyTypes')}</p>;
  }

  return (
    <div className="flex flex-wrap lg:flex-nowrap gap-3">
      {buckets.map((bucket) => {
        const label = t(`buckets.types.${bucket.relatedEntityType}`, {
          defaultValue: bucket.relatedEntityType
        });
        return (
          <button
            key={bucket.relatedEntityType}
            type="button"
            onClick={() => onOpen(bucket.relatedEntityType)}
            className={clsx(
              'text-left border rounded-20px p-3 transition hover:shadow-sm cursor-pointer',
              'flex-1 min-w-[140px] lg:min-w-0 basis-[calc(50%-0.375rem)] sm:basis-[calc(33.333%-0.5rem)] lg:basis-0',
              cardClass[bucket.relatedEntityType] ?? 'bg-card border-border'
            )}
          >
            <div className="text-xs sm:text-sm font-medium text-foreground mb-1 truncate">
              {label}
            </div>
            <div
              className={clsx(
                'text-xl sm:text-2xl font-semibold',
                countClass[bucket.relatedEntityType] ?? 'text-foreground'
              )}
            >
              {bucket.fileCount}
            </div>
            <div className="text-xs text-Gray-400 mt-1 truncate">
              {bucket.recordCount === 1
                ? t('buckets.recordCountOne')
                : t('buckets.recordCount', { count: bucket.recordCount })}
            </div>
          </button>
        );
      })}
    </div>
  );
};

export default FileTypeGrid;
