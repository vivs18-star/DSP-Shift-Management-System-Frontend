import Icon from '@lib/Common/Icon';
import { currentUser } from '@redux/ducks/user';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

const TrainingHubWelcomeBanner = () => {
  const { t } = useTranslation('trainingHubLearner');
  const user = useSelector(currentUser);
  const firstName =
    user?.firstName?.trim() ||
    t('welcome.nameFallback', { defaultValue: 'there' });

  return (
    <section className="relative shrink-0 rounded-2xl border border-border bg-dsp-hub-accent-surface px-5 py-6 sm:px-8 sm:py-8">
      <div className="relative flex items-center justify-between gap-6">
        <div className="min-w-0 max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-dsp-hub-link">
            {t('welcome.eyebrow', { name: firstName })}
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-[1.75rem]">
            {t('welcome.headline')}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
            {t('welcome.body')}
          </p>
        </div>
        <div
          className="pointer-events-none hidden shrink-0 items-center justify-center sm:flex"
          aria-hidden
        >
          <span className="flex size-24 items-center justify-center rounded-full bg-dsp-hub-panel/80 shadow-sm ring-1 ring-dsp-hub-panel-border md:size-28">
            <Icon
              name="graduationcap"
              className="icon-wrapper h-12 w-12 stroke-dsp-hub-link md:h-14 md:w-14"
            />
          </span>
        </div>
      </div>
    </section>
  );
};

export default TrainingHubWelcomeBanner;
