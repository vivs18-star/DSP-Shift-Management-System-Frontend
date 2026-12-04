import { useEffect, useState } from 'react';

import LanguageSelectDropdown from '@components/LanguageSwitcher/LanguageSelectDropdown';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import {
  UI_SCALE_OPTIONS,
  type UiScaleValue
} from '@/constants/displayPreferences';
import {
  normalizePreferredLanguage,
  type PreferredLanguage
} from '@/constants/preferredLanguage';
import i18n from '@/i18n';

type WelcomeToUnityModalProps = {
  isOpen: boolean;
  initialLanguage: PreferredLanguage;
  onConfirm: (payload: {
    preferredLanguage: PreferredLanguage;
    scale: UiScaleValue;
  }) => Promise<void>;
};

const WelcomeToUnityModal = ({
  isOpen,
  initialLanguage,
  onConfirm
}: WelcomeToUnityModalProps) => {
  const { t } = useTranslation('profile');
  const [selectedLanguage, setSelectedLanguage] =
    useState<PreferredLanguage>(initialLanguage);
  const [selectedScale, setSelectedScale] = useState<UiScaleValue | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const language = normalizePreferredLanguage(initialLanguage);
    setSelectedLanguage(language);
    setSelectedScale(null);
    setSaveFailed(false);
    void i18n.changeLanguage(language);
    document.documentElement.lang = language;
  }, [initialLanguage, isOpen]);

  const handleLanguageSelect = (language: PreferredLanguage) => {
    setSelectedLanguage(language);
    setSaveFailed(false);
    void i18n.changeLanguage(language);
    document.documentElement.lang = language;
  };

  const handleConfirm = async () => {
    if (selectedScale === null || isSaving) return;

    setIsSaving(true);
    setSaveFailed(false);
    try {
      await onConfirm({
        preferredLanguage: selectedLanguage,
        scale: selectedScale
      });
    } catch {
      setSaveFailed(true);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => undefined}
      hideCloseButton
      width="md"
      parentClassName="z-[120]"
      className="!rounded-2xl"
      modalBodyRGClassName="!p-5 sm:!p-7"
      footerClassName="!px-5 sm:!px-7"
      footer={
        <Button
          variant="filled"
          title={isSaving ? t('welcome.saving') : t('welcome.continue')}
          onClick={() => void handleConfirm()}
          isLoading={isSaving}
          isDisabled={selectedScale === null || isSaving}
          className="min-h-12 w-full rounded-xl font-semibold!"
          parentClassName="w-full"
        />
      }
    >
      <div className="flex flex-col gap-6">
        <header className="space-y-2">
          <h2 className="text-xl font-semibold text-foreground sm:text-2xl">
            {t('welcome.title')}
          </h2>
          <p className="text-sm leading-6 text-muted-foreground">
            {t('welcome.description')}
          </p>
        </header>

        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-foreground">
            {t('welcome.languageSection')}
          </h3>
          <LanguageSelectDropdown
            value={selectedLanguage}
            onChange={handleLanguageSelect}
            disabled={isSaving}
            doubleWidth
          />
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-foreground">
            {t('display.title')}
          </h3>
          <p className="text-sm leading-6 text-muted-foreground">
            {t('display.description')}
          </p>
          <div
            role="radiogroup"
            aria-label={t('display.title')}
            className="grid grid-cols-2 gap-3 sm:grid-cols-3"
          >
            {UI_SCALE_OPTIONS.map(({ value, labelKey }) => {
              const isSelected = selectedScale === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  aria-label={`${value}% ${t(`display.scaleLabels.${labelKey}`)}`}
                  onClick={() => {
                    setSelectedScale(value);
                    setSaveFailed(false);
                  }}
                  className={clsx(
                    'min-h-24 rounded-xl border p-3 text-left transition-colors focus:outline-none focus:ring-2 focus:ring-primary',
                    isSelected
                      ? 'border-primary bg-primary/5'
                      : 'border-border bg-card hover:bg-muted/40'
                  )}
                >
                  <span className="block text-lg font-semibold text-foreground">
                    {value}%
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {t(`display.scaleLabels.${labelKey}`)}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-border bg-muted/30 p-4">
          <p className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t('display.preview')}
          </p>
          <div className="flex min-h-16 items-center justify-center overflow-hidden rounded-lg bg-card">
            <div
              className="origin-center text-center transition-transform"
              style={{
                transform: `scale(${(selectedScale ?? 100) / 100})`
              }}
            >
              <p className="text-sm font-semibold text-foreground">
                {selectedScale ?? 100}%
              </p>
              <p className="text-xs text-muted-foreground">
                {t('display.previewText')}
              </p>
            </div>
          </div>
        </section>

        {saveFailed ? (
          <p role="alert" className="text-sm text-red">
            {t('welcome.saveError')}
          </p>
        ) : null}
      </div>
    </Modal>
  );
};

export default WelcomeToUnityModal;
