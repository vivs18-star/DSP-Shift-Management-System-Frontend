import Icon, { type IconNameType } from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import type { TrainingContentType } from '@api/types/trainingHub.dto';

const CATEGORIES: Array<{
  type: TrainingContentType;
  icon: IconNameType;
  tileClass: string;
  iconClass: string;
}> = [
  {
    type: 'VIDEO',
    icon: 'circleplay',
    tileClass: 'bg-emerald-500/15',
    iconClass: 'stroke-emerald-600 dark:stroke-emerald-300'
  },
  {
    type: 'SELF_GUIDED',
    icon: 'graduationcap',
    tileClass: 'bg-sky-500/15',
    iconClass: 'stroke-sky-600 dark:stroke-sky-300'
  },
  {
    type: 'SOP_GUIDE',
    icon: 'filetext',
    tileClass: 'bg-violet-500/15',
    iconClass: 'stroke-violet-600 dark:stroke-violet-300'
  },
  {
    type: 'QUICK_RESOURCE',
    icon: 'link',
    tileClass: 'bg-amber-500/15',
    iconClass: 'stroke-amber-700 dark:stroke-amber-300'
  }
];

type Props = {
  activeType: TrainingContentType | '';
  onSelect: (type: TrainingContentType) => void;
};

const TrainingHubCategoryCards = ({ activeType, onSelect }: Props) => {
  const { t } = useTranslation('trainingHubLearner');

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {CATEGORIES.map(({ type, icon, tileClass, iconClass }) => {
        const active = activeType === type;
        return (
          <button
            key={type}
            type="button"
            onClick={() => onSelect(type)}
            className={clsx(
              'group flex h-full min-h-[148px] cursor-pointer flex-col gap-3 rounded-2xl border bg-dsp-hub-panel p-4 text-left transition',
              'hover:border-dsp-hub-link/40 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
              active
                ? 'border-dsp-hub-link/50 ring-1 ring-dsp-hub-link/30'
                : 'border-border'
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <span
                className={clsx(
                  'flex size-11 items-center justify-center rounded-xl',
                  tileClass
                )}
              >
                <Icon
                  name={icon}
                  className={clsx('icon-wrapper h-5 w-5', iconClass)}
                />
              </span>
              <Icon
                name="nextarrow"
                className="icon-wrapper mt-1 h-4 w-4 stroke-muted-foreground transition group-hover:stroke-dsp-hub-link"
              />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-foreground">
                {type === 'SELF_GUIDED'
                  ? t('sections.selfGuided')
                  : t(`filters.${type}`)}
              </h3>
              <p className="mt-1 text-sm leading-snug text-muted-foreground">
                {t(`categoryCards.${type}`)}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
};

export default TrainingHubCategoryCards;
