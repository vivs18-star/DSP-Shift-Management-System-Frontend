import { useEffect, useState } from 'react';

import {
  DEFAULT_STALE_AFTER_MS,
  getDataFreshnessReason
} from '@api/utils/dataFreshness';
import Button from '@lib/Common/Button';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { getNetworkOnline, onNetworkChange } from '@/platform';

type StaleDataIndicatorProps = {
  /** React Query `dataUpdatedAt` of the data on screen (ms epoch). */
  dataUpdatedAt: number;
  isFetching?: boolean;
  isError?: boolean;
  /** Refetch / invalidate the queries behind the data on screen. */
  onRefresh: () => unknown;
  staleAfterMs?: number;
  className?: string;
};

const TICK_MS = 60_000;

const useIsOnline = () => {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  useEffect(() => {
    let active = true;
    void getNetworkOnline().then((online) => {
      if (active) setIsOnline(online);
    });
    const unsubscribe = onNetworkChange(setIsOnline);
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);
  return isOnline;
};

/**
 * Shows a "stale — last updated at …" marker with a refresh button when the
 * data on screen is old, could not be refreshed, or the device is offline.
 * Renders nothing while the data is fresh.
 */
const StaleDataIndicator = ({
  dataUpdatedAt,
  isFetching = false,
  isError = false,
  onRefresh,
  staleAfterMs = DEFAULT_STALE_AFTER_MS,
  className
}: StaleDataIndicatorProps) => {
  const { t, i18n } = useTranslation('common');
  const isOnline = useIsOnline();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    setNow(Date.now());
  }, [dataUpdatedAt]);

  const reason = getDataFreshnessReason({
    dataUpdatedAt,
    now,
    isOnline,
    isError,
    staleAfterMs
  });

  if (!reason) return null;

  let lastUpdated: string;
  try {
    lastUpdated = new Intl.DateTimeFormat(i18n.language || undefined, {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(new Date(dataUpdatedAt));
  } catch {
    lastUpdated = new Date(dataUpdatedAt).toLocaleString();
  }

  return (
    <div
      role="status"
      data-testid="stale-data-indicator"
      className={clsx(
        'flex flex-col gap-2 rounded-10px border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100',
        className
      )}
    >
      <div className="min-w-0">
        <p className="font-medium">
          {t('staleData.title', { time: lastUpdated })}
        </p>
        <p className="text-xs opacity-80">{t(`staleData.reason.${reason}`)}</p>
      </div>
      <Button
        type="button"
        variant="outline"
        title={t('staleData.refresh')}
        onClick={() => void onRefresh()}
        isLoading={isFetching}
        isDisabled={!isOnline || isFetching}
        className="rounded-md! shrink-0 px-2.5! py-1.5! text-xs!"
      />
    </div>
  );
};

export default StaleDataIndicator;
