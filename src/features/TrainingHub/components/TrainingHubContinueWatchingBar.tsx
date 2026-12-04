import { ROUTES } from '@constant/routesPath';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import TrainingHubCardThumb from './TrainingHubCardThumb';

import type { TrainingContentDTO } from '@api/types/trainingHub.dto';

type Props = {
  item: TrainingContentDTO;
  percent: number;
};

const TrainingHubContinueWatchingBar = ({ item, percent }: Props) => {
  const { t } = useTranslation('trainingHubLearner');
  const clamped = Math.min(100, Math.max(0, percent));
  const href =
    ROUTES.TRAINING_HUB_VIDEO.navigatePath?.(item.id) ??
    `/training/videos/${item.id}`;

  return (
    <section
      aria-label={t('continueWatching.title')}
      className="overflow-hidden rounded-2xl border border-dsp-hub-link/30 bg-dsp-hub-accent-surface"
    >
      <Link
        to={href}
        className="flex cursor-pointer items-center gap-3 p-3 sm:gap-4 sm:p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <TrainingHubCardThumb
          item={item}
          className="h-16 w-24 shrink-0 sm:h-20 sm:w-32"
          iconClassName="!h-7 !w-7 stroke-dsp-hub-link/70"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-dsp-hub-link">
            {t('continueWatching.title')}
          </p>
          <h3 className="mt-0.5 truncate text-sm font-semibold text-foreground sm:text-base">
            {item.title}
          </h3>
          <div className="mt-2 flex items-center gap-2">
            <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-dsp-cta transition-[width]"
                style={{ width: `${clamped}%` }}
              />
            </div>
            <span className="shrink-0 text-[11px] font-medium text-dsp-hub-link">
              {t('continueLearning.percentCompleted', { percent: clamped })}
            </span>
          </div>
        </div>
        <span className="hidden shrink-0 rounded-lg bg-primarybtn px-3 py-2 text-sm font-semibold text-white sm:inline-flex">
          {t('actions.continueWatching')}
        </span>
      </Link>
    </section>
  );
};

export default TrainingHubContinueWatchingBar;
