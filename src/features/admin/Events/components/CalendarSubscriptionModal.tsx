import { useEffect, useState } from 'react';

import { useEventIcsToken, useRegenerateEventIcsToken } from '@api/events';
import { BASE_URL } from '@constant/index';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { showToast } from '@/helper';

type CalendarProvider = 'google' | 'outlook' | 'apple';

type Props = {
  isOpen: boolean;
  onClose: () => void;
};

const PROVIDERS: CalendarProvider[] = ['google', 'outlook', 'apple'];

export default function CalendarSubscriptionModal({ isOpen, onClose }: Props) {
  const { t } = useTranslation('events');
  const [provider, setProvider] = useState<CalendarProvider | null>(null);
  const { data: tokenData, isLoading } = useEventIcsToken(isOpen);
  const { mutateAsync: regenerate, isPending: regenerating } =
    useRegenerateEventIcsToken();

  const absoluteUrl = tokenData?.path
    ? `${BASE_URL.replace(/\/$/, '')}${tokenData.path}`
    : '';

  useEffect(() => {
    if (!isOpen) setProvider(null);
  }, [isOpen]);

  const handleCopy = async () => {
    if (!absoluteUrl) return;
    await navigator.clipboard.writeText(absoluteUrl);
    showToast(t('copied'), 'SUCCESS');
  };

  const handleRegenerate = async () => {
    if (!window.confirm(t('regenerateConfirm'))) return;
    await regenerate();
    showToast(t('regenerated'), 'SUCCESS');
  };

  const steps = provider
    ? (t(`subscription.providers.${provider}.steps`, {
        returnObjects: true
      }) as string[])
    : [];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('subscription.modalTitle')}
      width="md"
      className="w-full rounded-2xl sm:w-[720px]"
    >
      <div className="flex flex-col gap-5">
        <div className="rounded-xl border border-border bg-muted/20 p-4">
          <p className="text-sm font-medium text-foreground">
            {t('subscription.howItWorksTitle')}
          </p>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs text-muted-foreground">
            <li>{t('subscription.howItWorks.notRealtime')}</li>
            <li>{t('subscription.howItWorks.refresh')}</li>
            <li>{t('subscription.howItWorks.updates')}</li>
            <li>{t('subscription.howItWorks.direction')}</li>
            <li>{t('subscription.howItWorks.prefix')}</li>
            <li>{t('subscription.howItWorks.reminders')}</li>
          </ul>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium text-foreground">
            {t('subscription.chooseProvider')}
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            {PROVIDERS.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setProvider(id)}
                className={clsx(
                  'rounded-xl border px-3 py-3 text-left text-sm font-medium transition-colors',
                  provider === id
                    ? 'border-primary bg-primary/10 text-foreground'
                    : 'border-border bg-card text-foreground hover:bg-muted/40'
                )}
              >
                <span className="flex items-center gap-2">
                  <Icon name="calendar" className="icon-wrapper h-4 w-4" />
                  {t(`subscription.providers.${id}.label`)}
                </span>
              </button>
            ))}
          </div>
        </div>

        {provider ? (
          <div className="rounded-xl border border-border bg-card p-4">
            <h4 className="text-sm font-semibold text-foreground">
              {t(`subscription.providers.${provider}.title`)}
            </h4>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-foreground">
              {Array.isArray(steps)
                ? steps.map((step) => <li key={step}>{step}</li>)
                : null}
            </ol>

            <div className="mt-4">
              <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t('subscription.yourUrl')}
              </p>
              {isLoading ? (
                <p className="text-xs text-muted-foreground">
                  {t('subscription.loadingUrl')}
                </p>
              ) : (
                <div className="break-all rounded-lg border border-border bg-muted/30 px-3 py-2 font-mono text-[11px] text-foreground">
                  {absoluteUrl || '—'}
                </div>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="filled"
                  title={t('copyUrl')}
                  onClick={() => void handleCopy()}
                  isDisabled={!absoluteUrl || isLoading}
                />
                <Button
                  type="button"
                  variant="outline"
                  title={t('regenerate')}
                  isDisabled={regenerating || isLoading}
                  onClick={() => void handleRegenerate()}
                />
              </div>
            </div>

            <p className="mt-4 text-xs text-amber-700 dark:text-amber-400">
              {t('syncWarning')}
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t('subscription.selectPrompt')}
          </p>
        )}

        <div className="flex justify-end border-t border-border pt-4">
          <Button
            type="button"
            variant="outline"
            title={t('common:buttons.close')}
            onClick={onClose}
            className="rounded-10px"
          />
        </div>
      </div>
    </Modal>
  );
}
