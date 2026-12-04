import { formatDurationSeconds } from '@features/admin/TrainingHub/utils/trainingHubShared';
import Icon, { type IconNameType } from '@lib/Common/Icon';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { formatDate } from '@/helper/dateUtils';

import { trainingUpdatedDay } from '../utils/normalizeTrainingContent';

import { trainingItemHref } from './TrainingContentCard';

import type { TrainingContentDTO } from '@api/types/trainingHub.dto';

const TYPE_ICON: Record<TrainingContentDTO['contentType'], IconNameType> = {
  VIDEO: 'circleplay',
  SELF_GUIDED: 'graduationcap',
  SOP_GUIDE: 'filetext',
  QUICK_RESOURCE: 'link'
};

type Props = {
  items: TrainingContentDTO[];
  onSelfGuided: (launchPath: string | null) => void;
};

const TrainingHubRecentList = ({ items, onSelfGuided }: Props) => {
  const { t } = useTranslation(['trainingHubLearner', 'trainingHub']);

  return (
    <ul className="flex flex-col gap-2">
      {items.map((item) => {
        const minutes = formatDurationSeconds(item.durationSeconds);
        const metaParts = [
          t(`filters.${item.contentType}`),
          minutes ? t('minutes', { count: minutes }) : null
        ].filter(Boolean);

        const body = (
          <>
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-dsp-hub-accent-surface">
              <Icon
                name={TYPE_ICON[item.contentType]}
                className="icon-wrapper h-4 w-4 stroke-dsp-hub-link"
              />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-foreground">
                {item.title}
              </span>
              <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                {metaParts.join(' • ')}
              </span>
            </span>
            <span className="shrink-0 text-xs text-muted-foreground">
              {formatDate(trainingUpdatedDay(item))}
            </span>
          </>
        );

        if (item.contentType === 'SELF_GUIDED') {
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onSelfGuided(item.launchPath)}
                className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-transparent px-2 py-2.5 text-left transition hover:border-border hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {body}
              </button>
            </li>
          );
        }

        return (
          <li key={item.id}>
            <Link
              to={trainingItemHref(item)}
              className="flex cursor-pointer items-center gap-3 rounded-xl border border-transparent px-2 py-2.5 transition hover:border-border hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {body}
            </Link>
          </li>
        );
      })}
    </ul>
  );
};

export default TrainingHubRecentList;
