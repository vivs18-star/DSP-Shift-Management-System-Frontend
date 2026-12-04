import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import type { TrainingContentStatus } from '@api/types/trainingHub.dto';

const STATUS_CLASS: Record<TrainingContentStatus, string> = {
  DRAFT: 'bg-muted text-foreground',
  PUBLISHED:
    'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
  ARCHIVED: 'bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-100'
};

const TrainingStatusPill = ({ status }: { status: TrainingContentStatus }) => {
  const { t } = useTranslation('trainingHub');
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold',
        STATUS_CLASS[status]
      )}
    >
      {t(`status.${status}`)}
    </span>
  );
};

export default TrainingStatusPill;
