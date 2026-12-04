import { ROUTES } from '@constant/routesPath';
import { formatDurationSeconds } from '@features/admin/TrainingHub/utils/trainingHubShared';
import Button from '@lib/Common/Button';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { formatDate } from '@/helper/dateUtils';

import type { TrainingContentDTO } from '@api/types/trainingHub.dto';

type Props = {
  item: TrainingContentDTO;
  ctaLabel: string;
  onCta?: () => void;
  href?: string;
};

const TrainingContentCard = ({ item, ctaLabel, onCta, href }: Props) => {
  const { t } = useTranslation(['trainingHubLearner', 'trainingHub']);
  const minutes = formatDurationSeconds(item.durationSeconds);

  const meta = (
    <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
      <span>
        {t('meta.category')}: {t(`trainingHub:categories.${item.category}`)}
      </span>
      {minutes ? (
        <span>
          {t('meta.duration')}: {t('minutes', { count: minutes })}
        </span>
      ) : null}
      {item.audienceRoles?.length ? (
        <span>
          {t('meta.audience')}: {item.audienceRoles.join(', ')}
        </span>
      ) : null}
      <span>
        {t('meta.owner')}: {item.ownerName}
      </span>
      <span>
        {t('meta.updated')}: {formatDate(item.contentUpdatedAt.slice(0, 10))}
      </span>
      {item.mediaMimeType || item.externalUrl ? (
        <span>
          {t('meta.format')}:{' '}
          {item.mediaMimeType || (item.externalUrl ? 'External link' : '—')}
        </span>
      ) : null}
    </div>
  );

  const body = (
    <>
      <h3 className="text-base font-semibold text-foreground">{item.title}</h3>
      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
        {item.shortDescription}
      </p>
      {meta}
    </>
  );

  return (
    <article className="flex h-full flex-col justify-between rounded-xl border border-border bg-card p-4">
      <div>{body}</div>
      <div className="mt-4">
        {href ? (
          <Link
            to={href}
            className="inline-flex h-10 cursor-pointer items-center justify-center rounded-lg bg-primarybtn px-4 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {ctaLabel}
          </Link>
        ) : (
          <Button
            type="button"
            variant="filled"
            title={ctaLabel}
            onClick={onCta}
            className="h-10 cursor-pointer"
          />
        )}
      </div>
    </article>
  );
};

export const trainingItemHref = (item: TrainingContentDTO) => {
  if (item.contentType === 'VIDEO') {
    return (
      ROUTES.TRAINING_HUB_VIDEO.navigatePath?.(item.id) ??
      `/training/videos/${item.id}`
    );
  }
  if (
    item.contentType === 'SOP_GUIDE' ||
    item.contentType === 'QUICK_RESOURCE'
  ) {
    return (
      ROUTES.TRAINING_HUB_RESOURCE.navigatePath?.(item.id) ??
      `/training/resources/${item.id}`
    );
  }
  return item.launchPath || '/training/dsp?mode=full';
};

export default TrainingContentCard;
