import { formatDurationSeconds } from '@features/admin/TrainingHub/utils/trainingHubShared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { formatDate } from '@/helper/dateUtils';

import { trainingUpdatedDay } from '../utils/normalizeTrainingContent';

import { trainingItemHref } from './TrainingContentCard';
import TrainingHubCardThumb from './TrainingHubCardThumb';

import type {
  TrainingContentDTO,
  TrainingMediaDTO
} from '@api/types/trainingHub.dto';

type Props = {
  item: TrainingContentDTO;
  ctaLabel: string;
  onSelfGuided?: () => void;
  /**
   * Admin preview: the card renders exactly as learners see it, but clicking
   * calls `onPreviewOpen` instead of navigating, so the admin form stays mounted.
   */
  preview?: boolean;
  previewMedia?: TrainingMediaDTO | null;
  onPreviewOpen?: () => void;
};

const TrainingHubUpdatedCard = ({
  item,
  ctaLabel,
  onSelfGuided,
  preview = false,
  previewMedia,
  onPreviewOpen
}: Props) => {
  const { t } = useTranslation(['trainingHubLearner', 'trainingHub']);
  const minutes = formatDurationSeconds(item.durationSeconds);
  const meta = [
    minutes ? t('minutes', { count: minutes }) : null,
    formatDate(trainingUpdatedDay(item))
  ]
    .filter(Boolean)
    .join(' • ');

  const content = (
    <>
      <TrainingHubCardThumb
        item={item}
        className="h-32 w-full"
        preview={preview}
        previewMedia={previewMedia}
      />
      <div className="mt-3 flex flex-wrap gap-1.5">
        <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-foreground">
          {t(`filters.${item.contentType}`)}
        </span>
        <span className="rounded-full bg-dsp-hub-accent-surface px-2.5 py-0.5 text-[11px] font-semibold text-dsp-hub-link">
          {t(`trainingHub:categories.${item.category}`)}
        </span>
      </div>
      <h3 className="mt-2 line-clamp-2 text-sm font-semibold text-foreground">
        {item.title}
      </h3>
      <p className="mt-1 text-xs text-muted-foreground">{meta}</p>
      <span className="mt-3 inline-flex text-sm font-semibold text-dsp-hub-link">
        {ctaLabel}
      </span>
    </>
  );

  const className =
    'flex h-full cursor-pointer flex-col rounded-2xl border border-border bg-dsp-hub-panel p-3 text-left transition hover:border-dsp-hub-link/40 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

  if (preview) {
    return (
      <button type="button" onClick={onPreviewOpen} className={className}>
        {content}
      </button>
    );
  }

  if (item.contentType === 'SELF_GUIDED') {
    return (
      <button type="button" onClick={onSelfGuided} className={className}>
        {content}
      </button>
    );
  }

  return (
    <Link to={trainingItemHref(item)} className={className}>
      {content}
    </Link>
  );
};

export default TrainingHubUpdatedCard;
