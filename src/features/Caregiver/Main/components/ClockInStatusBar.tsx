import { useEffect, useState } from 'react';

import { getReverseGeoLocation } from '@api/utils/getReverseGeoLocation';
import { getCurrentPositionOrThrow } from '@features/Caregiver/NewShift/services/location.service';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { formatTime12Hour } from '@/helper/dateUtils';

type Props = {
  isClockedIn: boolean;
  isLoading?: boolean;
  isDisabled?: boolean;
  activeShiftLabel?: string;
  onPrimaryAction: () => void;
  className?: string;
};

function truncateAddress(address: string, max = 22): string {
  const cleaned = address.trim();
  if (cleaned.length <= max) return cleaned;
  return `${cleaned.slice(0, max - 3).trimEnd()}...`;
}

export default function ClockInStatusBar({
  isClockedIn,
  isLoading = false,
  isDisabled = false,
  activeShiftLabel,
  onPrimaryAction,
  className
}: Props) {
  const { t } = useTranslation('dsp');
  const [now, setNow] = useState(() => new Date());
  const [locationLabel, setLocationLabel] = useState(
    t('main.locationUnavailable', { defaultValue: 'Location unavailable' })
  );

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const coords = await getCurrentPositionOrThrow();
        const address = await getReverseGeoLocation(
          coords.latitude,
          coords.longitude
        );
        if (cancelled) return;
        const value = String(address ?? '').trim();
        setLocationLabel(
          value
            ? truncateAddress(value)
            : t('main.locationUnavailable', {
                defaultValue: 'Location unavailable'
              })
        );
      } catch {
        if (!cancelled) {
          setLocationLabel(
            t('main.locationUnavailable', {
              defaultValue: 'Location unavailable'
            })
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [t]);

  const title = isClockedIn
    ? t('main.activeShiftTitle')
    : t('main.clockInTitle');
  const subtitle = isClockedIn
    ? activeShiftLabel || t('main.activeShiftClientFallback')
    : t('main.clockInSubtitle');
  const actionTitle = isClockedIn
    ? t('main.continueCurrentShift')
    : t('myShift.clockIn');

  return (
    <div
      className={clsx(
        'grid w-full min-w-0 grid-cols-1 gap-3 rounded-[14px] border border-dsp-hub-panel-border bg-dsp-hub-panel p-4 sm:p-5',
        'lg:grid-cols-[30%_23.333%_23.333%_23.333%] lg:items-center lg:gap-0',
        className
      )}
    >
      {/* 30% — status */}
      <div className="flex min-w-0 items-center gap-3 lg:pr-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-dsp-hub-accent-surface text-dsp-hub-accent">
          <Icon name="clock" className="icon-wrapper h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold leading-5 text-foreground">
            {title}
          </p>
          <p className="mt-0.5 line-clamp-2 text-[12px] leading-4 text-muted-foreground">
            {subtitle}
          </p>
        </div>
      </div>

      {/* 23.333% — location */}
      <div className="flex min-w-0 items-center gap-2.5 lg:border-l lg:border-border lg:px-4">
        <Icon
          name="location"
          className="icon-wrapper h-4 w-4 shrink-0 text-muted-foreground"
        />
        <div className="min-w-0">
          <p className="text-[11px] font-medium leading-4 text-muted-foreground">
            {t('main.currentLocation', { defaultValue: 'Current Location' })}
          </p>
          <p className="truncate text-[13px] font-semibold leading-5 text-foreground">
            {locationLabel}
          </p>
        </div>
      </div>

      {/* 23.333% — current time (no divider before button) */}
      <div className="flex min-w-0 items-center gap-2.5 lg:border-l lg:border-border lg:px-4">
        <Icon
          name="timer"
          className="icon-wrapper h-4 w-4 shrink-0 text-muted-foreground"
        />
        <div className="min-w-0">
          <p className="text-[11px] font-medium leading-4 text-muted-foreground">
            {t('main.currentTime', { defaultValue: 'Current Time' })}
          </p>
          <p className="text-[13px] font-semibold leading-5 text-foreground">
            {formatTime12Hour(now.toISOString())}
          </p>
        </div>
      </div>

      {/* 23.333% — action */}
      <div className="flex min-w-0 items-center lg:pl-3">
        <Button
          type="button"
          variant="none"
          title={actionTitle}
          onClick={onPrimaryAction}
          isLoading={isLoading}
          isDisabled={isDisabled}
          icon={<Icon name="nextarrow" className="icon-wrapper h-4 w-4" />}
          parentClassName="w-full"
          className="h-[52px] min-h-[52px] w-full cursor-pointer rounded-xl bg-dsp-cta px-4 text-sm font-semibold text-on-brand hover:bg-dsp-cta/90"
        />
      </div>
    </div>
  );
}
