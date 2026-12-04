import { useEffect, useMemo, useRef, useState } from 'react';

import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import moment from 'moment-timezone';
import { useTranslation } from 'react-i18next';

import {
  CURATED_TIMEZONES,
  UI_SCALE_OPTIONS,
  type UiScaleValue
} from '@/constants/displayPreferences';
import { showToast } from '@/helper';
import { formatTimezoneOptionLabel } from '@/helper/dateUtils';
import { guessBrowserTimezone } from '@/helper/preferredTimezone';
import { useDisplayPreferences } from '@/providers/DisplayPreferencesProvider';

type ScaleControlProps = {
  device: 'desktop' | 'mobile';
  isActive: boolean;
  isSaving: boolean;
  value: UiScaleValue | null;
  onChange: (scale: UiScaleValue) => void;
};

const ScaleControl = ({
  device,
  isActive,
  isSaving,
  value,
  onChange
}: ScaleControlProps) => {
  const { t } = useTranslation('profile');
  const deviceLabel = t(`display.${device}`);
  const groupLabel = isActive
    ? `${deviceLabel} ${t('display.activeOnThisDevice')}`
    : deviceLabel;

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon
            name={device === 'desktop' ? 'laptopMinimal' : 'phone'}
            strokeWidth="1.5"
            className="size-5 stroke-primary dark:stroke-base100"
          />
          <p className="text-sm font-semibold text-grey500">{deviceLabel}</p>
        </div>
        {isActive && (
          <span className="rounded-full bg-success100 px-2 py-1 text-[10px] font-medium text-success700 dark:bg-dsp-hub-accent-surface dark:text-success500">
            {t('display.activeOnThisDevice')}
          </span>
        )}
      </div>

      <div
        role="radiogroup"
        aria-label={groupLabel}
        className="grid grid-cols-3 gap-2"
      >
        {UI_SCALE_OPTIONS.map(({ value: option, labelKey }) => {
          const isSelected = value === option;
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={`${deviceLabel} ${option}% ${t(
                `display.scaleLabels.${labelKey}`
              )}`}
              disabled={isSaving}
              onClick={() => onChange(option)}
              className={clsx(
                'min-h-14 rounded-lg border px-2 py-2 text-center transition-colors focus:outline-none focus:ring-2 focus:ring-primary disabled:cursor-wait disabled:opacity-60',
                isSelected
                  ? 'border-primary bg-primary/5 text-primary dark:bg-base500'
                  : 'border-mediumDarkBorder bg-white text-grey500 hover:bg-grey100 dark:border-base200 dark:bg-base400'
              )}
            >
              <span className="block text-sm font-semibold">{option}%</span>
              <span className="mt-0.5 block truncate text-[10px] text-grey400">
                {t(`display.scaleLabels.${labelKey}`)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

const DisplayPreferencesCard = () => {
  const { t } = useTranslation('profile');
  const {
    preferredTimezone,
    uiScaleDesktop,
    uiScaleMobile,
    isMobileDevice,
    updatePreferences
  } = useDisplayPreferences();
  const [desktopScale, setDesktopScale] = useState<UiScaleValue | null>(
    uiScaleDesktop
  );
  const [mobileScale, setMobileScale] = useState<UiScaleValue | null>(
    uiScaleMobile
  );
  const [timezone, setTimezone] = useState(preferredTimezone);
  const [isSaving, setIsSaving] = useState(false);
  const saveInFlightRef = useRef(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => setDesktopScale(uiScaleDesktop), [uiScaleDesktop]);
  useEffect(() => setMobileScale(uiScaleMobile), [uiScaleMobile]);
  useEffect(() => setTimezone(preferredTimezone), [preferredTimezone]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const timezoneOptions = useMemo(() => {
    const options: { id: string; labelKey?: string }[] = [...CURATED_TIMEZONES];
    if (!options.some((option) => option.id === timezone)) {
      options.push({ id: timezone });
    }
    return options;
  }, [timezone]);

  const beginSave = () => {
    if (saveInFlightRef.current) return false;
    saveInFlightRef.current = true;
    setIsSaving(true);
    return true;
  };

  const finishSave = () => {
    saveInFlightRef.current = false;
    setIsSaving(false);
  };

  const saveScale = async (
    device: 'desktop' | 'mobile',
    scale: UiScaleValue
  ) => {
    const previous = device === 'desktop' ? desktopScale : mobileScale;
    if (scale === previous || !beginSave()) return;

    const setScale = device === 'desktop' ? setDesktopScale : setMobileScale;

    setScale(scale);
    try {
      await updatePreferences(
        device === 'desktop'
          ? { uiScaleDesktop: scale }
          : { uiScaleMobile: scale }
      );
      showToast(t('display.saved'), 'SUCCESS');
    } catch {
      setScale(previous);
      showToast(t('display.saveError'), 'ERROR');
    } finally {
      finishSave();
    }
  };

  const saveTimezone = async (nextTimezone: string) => {
    if (!nextTimezone || nextTimezone === timezone || !beginSave()) return;

    const previous = timezone;
    setTimezone(nextTimezone);
    try {
      await updatePreferences({ preferredTimezone: nextTimezone });
      showToast(t('display.saved'), 'SUCCESS');
    } catch {
      setTimezone(previous);
      showToast(t('display.saveError'), 'ERROR');
    } finally {
      finishSave();
    }
  };

  const activeScale = isMobileDevice ? mobileScale : desktopScale;

  return (
    <section className="border border-mediumDarkBorder rounded-xl p-4 bg-white lg:p-[20px] dark:bg-base400 dark:border-base200">
      <h2 className="mb-4 text-[18px] font-semibold text-grey500 lg:mb-[20px]">
        {t('display.cardTitle')}
      </h2>

      <div className="space-y-5">
        <div>
          <h3 className="text-sm font-semibold text-grey500">
            {t('display.title')}
          </h3>
          <p className="mt-1 text-xs leading-5 text-grey400">
            {t('display.description')}
          </p>
        </div>

        <ScaleControl
          device="desktop"
          isActive={!isMobileDevice}
          isSaving={isSaving}
          value={desktopScale}
          onChange={(scale) => void saveScale('desktop', scale)}
        />

        <ScaleControl
          device="mobile"
          isActive={isMobileDevice}
          isSaving={isSaving}
          value={mobileScale}
          onChange={(scale) => void saveScale('mobile', scale)}
        />

        <div className="rounded-lg border border-mediumDarkBorder bg-grey100/50 p-3 dark:border-base200 dark:bg-base500">
          <p className="text-[10px] font-medium uppercase tracking-wide text-grey400">
            {t('display.preview')}
          </p>
          <div className="mt-2 flex min-h-12 items-center justify-center overflow-hidden rounded-md bg-white dark:bg-base400">
            <div
              className="origin-center text-center transition-transform"
              style={{ transform: `scale(${(activeScale ?? 100) / 100})` }}
            >
              <p className="text-xs font-semibold text-grey500">
                {activeScale ?? 100}%
              </p>
              <p className="text-[10px] text-grey400">
                {t('display.previewText')}
              </p>
            </div>
          </div>
        </div>

        <div className="border-t border-mediumDarkBorder pt-5 dark:border-base200">
          <div className="flex items-start gap-3">
            <Icon
              name="clock"
              strokeWidth="1"
              className="size-[34px] shrink-0 rounded-md border border-mediumDarkBorder p-1.5 stroke-primary dark:border-border dark:bg-base500 dark:stroke-base100"
            />
            <div className="min-w-0 flex-1">
              <label
                htmlFor="display-preferences-timezone"
                className="text-sm font-semibold text-grey500"
              >
                {t('display.timezoneTitle')}
              </label>
              <p className="mt-0.5 text-xs leading-5 text-grey400">
                {t('display.timezoneDescription')}
              </p>
              <select
                id="display-preferences-timezone"
                value={timezone}
                disabled={isSaving}
                onChange={(event) => void saveTimezone(event.target.value)}
                className="mt-3 h-10 w-full rounded-md border border-mediumDarkBorder bg-white px-3 text-xs text-grey500 outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:cursor-wait disabled:opacity-60 dark:border-base200 dark:bg-base500"
              >
                {timezoneOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {formatTimezoneOptionLabel(
                      option.id,
                      moment(now),
                      option.labelKey
                        ? t(`display.timezones.${option.labelKey}`)
                        : option.id
                    )}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void saveTimezone(guessBrowserTimezone())}
                className="mt-2 text-xs font-medium text-primary hover:underline disabled:cursor-wait disabled:opacity-60 dark:text-success500"
              >
                {t('display.detectDevice')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default DisplayPreferencesCard;
