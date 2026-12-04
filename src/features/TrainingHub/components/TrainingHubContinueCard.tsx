import { useTranslation } from 'react-i18next';

import TrainingHubCardThumb from './TrainingHubCardThumb';

import type { TrainingContentDTO } from '@api/types/trainingHub.dto';

type Props = {
  item: TrainingContentDTO;
  percent: number;
  ctaLabel: string;
  onContinue: () => void;
};

const TrainingHubContinueCard = ({
  item,
  percent,
  ctaLabel,
  onContinue
}: Props) => {
  const { t } = useTranslation(['trainingHubLearner', 'trainingHub']);
  const clamped = Math.min(100, Math.max(0, percent));

  return (
    <article className="flex h-full flex-col gap-4 sm:flex-row sm:items-stretch">
      <TrainingHubCardThumb
        item={item}
        className="h-28 w-full shrink-0 sm:h-auto sm:min-h-[140px] sm:w-32"
        iconClassName="!h-9 !w-9 stroke-dsp-hub-link/70"
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="text-base font-semibold text-foreground">
          {item.title}
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          {t(`filters.${item.contentType}`)}
          {' • '}
          {t(`trainingHub:categories.${item.category}`)}
        </p>
        <div className="mt-3">
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-dsp-cta transition-[width]"
              style={{ width: `${clamped}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs font-medium text-dsp-hub-link">
            {t('continueLearning.percentCompleted', { percent: clamped })}
          </p>
        </div>
        <div className="mt-auto pt-3">
          <button
            type="button"
            onClick={onContinue}
            className="inline-flex h-10 cursor-pointer items-center justify-center rounded-lg bg-primarybtn px-4 text-sm font-semibold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {ctaLabel}
          </button>
        </div>
      </div>
    </article>
  );
};

export default TrainingHubContinueCard;
