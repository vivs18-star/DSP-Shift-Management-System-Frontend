import { useMemo, useState } from 'react';

import { useNowTick } from '@features/Caregiver/NewShift/components/useNowTick';
import {
  PAUSE_INTERVAL_CHIP_MAX,
  formatPauseDurationLabel,
  formatPauseIntervalChip,
  sumPauseIntervals
} from '@features/Caregiver/shared/pauseIntervalDisplay';
import PauseIntervalsPanel from '@features/Caregiver/shared/PauseIntervalsPanel';
import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import Modal from '@lib/Common/Modal';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import type { PauseInterval } from './activeShiftControls';

type ShiftPauseIntervalsStripProps = {
  intervals: PauseInterval[];
  className?: string;
};

const ShiftPauseIntervalsStrip = ({
  intervals,
  className
}: ShiftPauseIntervalsStripProps) => {
  const { t } = useTranslation('dsp');
  const { isMobileLayout } = useResponsiveLayout();
  const [showMoreOpen, setShowMoreOpen] = useState(false);
  const hasOpenInterval = intervals.some((interval) => !interval.endedAt);
  const now = useNowTick(hasOpenInterval);

  const liveIntervals = useMemo(() => {
    if (!hasOpenInterval) return intervals;
    return intervals.map((interval) => {
      if (interval.endedAt) return interval;
      const startMs = new Date(interval.startedAt).getTime();
      if (Number.isNaN(startMs)) return interval;
      return {
        ...interval,
        durationSeconds: Math.max(0, Math.floor((now - startMs) / 1000))
      };
    });
  }, [intervals, hasOpenInterval, now]);

  const maxVisible = isMobileLayout
    ? PAUSE_INTERVAL_CHIP_MAX.mobile
    : PAUSE_INTERVAL_CHIP_MAX.desktop;

  const visible = useMemo(
    () => liveIntervals.slice(0, maxVisible),
    [liveIntervals, maxVisible]
  );
  const hasMore = liveIntervals.length > maxVisible;
  const adminTotal = sumPauseIntervals(liveIntervals, 'admin');
  const hasAdmin = liveIntervals.some((interval) => interval.kind === 'admin');

  if (liveIntervals.length === 0) return null;

  return (
    <>
      <div
        className={clsx(
          'flex min-w-0 flex-1 flex-wrap items-center justify-end gap-1.5',
          className
        )}
      >
        {visible.map((interval) => {
          const label =
            interval.kind === 'external2to1'
              ? t('pauseIntervals.externalTwoToOneN', {
                  n: interval.index,
                  defaultValue: `2:1 External ${interval.index}`
                })
              : t(
                  interval.kind === 'lunch'
                    ? 'pauseIntervals.lunchN'
                    : interval.kind === 'admin'
                      ? 'pauseIntervals.adminN'
                      : 'pauseIntervals.breakN',
                  { n: interval.index }
                );
          return (
            <span
              key={`${interval.kind}-${interval.index}-${interval.startedAt}`}
              className={clsx(
                'max-w-full truncate rounded-full border px-2.5 py-1 text-[11px] font-medium',
                interval.kind === 'lunch'
                  ? 'border-amber-200/80 bg-amber-50 text-amber-800 dark:border-amber-800/40 dark:bg-amber-950/30 dark:text-amber-200'
                  : interval.kind === 'admin'
                    ? 'border-violet-200/80 bg-violet-50 text-violet-800 dark:border-violet-800/40 dark:bg-violet-950/30 dark:text-violet-200'
                    : interval.kind === 'external2to1'
                      ? 'border-amber-400/80 bg-amber-100 text-amber-950 dark:border-amber-700/40 dark:bg-amber-900/30 dark:text-amber-100'
                      : 'border-border bg-muted text-muted-foreground'
              )}
              title={formatPauseIntervalChip(
                interval,
                label,
                t('pauseIntervals.inProgress')
              )}
            >
              {formatPauseIntervalChip(
                interval,
                label,
                t('pauseIntervals.inProgress')
              )}
            </span>
          );
        })}
        {hasAdmin ? (
          <span className="max-w-full truncate rounded-full border border-violet-300 bg-violet-100 px-2.5 py-1 text-[11px] font-semibold text-violet-900 dark:border-violet-700/50 dark:bg-violet-900/40 dark:text-violet-100">
            {t('pauseIntervals.totalAdmin', { defaultValue: 'Total Admin' })}
            {' · '}
            {formatPauseDurationLabel(adminTotal)}
          </span>
        ) : null}
        {hasMore ? (
          <button
            type="button"
            onClick={() => setShowMoreOpen(true)}
            className="rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-muted"
          >
            {t('pauseIntervals.showMore')}
          </button>
        ) : null}
      </div>

      <Modal
        isOpen={showMoreOpen}
        onClose={() => setShowMoreOpen(false)}
        title={t('pauseIntervals.modalTitle')}
        className="w-[420px] max-w-full"
        parentTitleInnerClassName="flex items-center justify-between"
        footer={
          <button
            type="button"
            onClick={() => setShowMoreOpen(false)}
            className="h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] text-grey500 font-medium border-[1px] border-mediumDarkBorder rounded-[6px] flex items-center justify-center md:h-[42px] w-auto dark:border-base200"
          >
            <span className="inline-block">{t('common:buttons.close')}</span>
          </button>
        }
      >
        <div className="py-2">
          <PauseIntervalsPanel intervals={liveIntervals} />
        </div>
      </Modal>
    </>
  );
};

export default ShiftPauseIntervalsStrip;
