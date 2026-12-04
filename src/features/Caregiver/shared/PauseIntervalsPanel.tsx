import {
  formatPauseDurationLabel,
  sumPauseIntervals
} from '@features/Caregiver/shared/pauseIntervalDisplay';
import { formatTime12Hour } from '@helper/dateUtils';
import { useTranslation } from 'react-i18next';

import type { PauseInterval } from './activeShiftControls';

type PauseIntervalsPanelProps = {
  intervals: PauseInterval[];
  /** Legacy totals when logs are empty */
  legacyLunchSeconds?: number | null;
  legacyBreakSeconds?: number | null;
  emptyMessage?: string;
  className?: string;
};

const PauseIntervalsPanel = ({
  intervals,
  legacyLunchSeconds,
  legacyBreakSeconds,
  emptyMessage,
  className
}: PauseIntervalsPanelProps) => {
  const { t } = useTranslation('dsp');
  const hasIntervals = intervals.length > 0;
  const lunchTotal = hasIntervals
    ? sumPauseIntervals(intervals, 'lunch')
    : Math.max(0, Number(legacyLunchSeconds || 0));
  const breakTotal = hasIntervals
    ? sumPauseIntervals(intervals, 'break')
    : Math.max(0, Number(legacyBreakSeconds || 0));
  const extTotal = hasIntervals
    ? sumPauseIntervals(intervals, 'external2to1')
    : 0;
  const adminTotal = hasIntervals ? sumPauseIntervals(intervals, 'admin') : 0;
  const hasAdmin = intervals.some((interval) => interval.kind === 'admin');
  const showLegacyOnly = !hasIntervals && (lunchTotal > 0 || breakTotal > 0);
  const summaryCols =
    (extTotal > 0 ? 1 : 0) + (hasAdmin ? 1 : 0) > 0
      ? 'grid-cols-2 sm:grid-cols-3'
      : 'grid-cols-2';

  if (!hasIntervals && !showLegacyOnly) {
    return (
      <p className="text-sm text-muted-foreground">
        {emptyMessage ?? t('pauseIntervals.empty')}
      </p>
    );
  }

  return (
    <div className={className ?? 'flex flex-col gap-3'}>
      {hasIntervals ? (
        <ul className="flex flex-col gap-2">
          {intervals.map((interval) => {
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
              <li
                key={`${interval.kind}-${interval.index}-${interval.startedAt}`}
                className={
                  interval.kind === 'admin'
                    ? 'rounded-xl border border-violet-200/80 bg-violet-50/70 px-3 py-2.5 dark:border-violet-800/40 dark:bg-violet-950/30'
                    : 'rounded-xl border border-border bg-muted/40 px-3 py-2.5'
                }
              >
                <p className="text-sm font-semibold text-foreground">{label}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {formatTime12Hour(interval.startedAt)}
                  {' – '}
                  {interval.endedAt
                    ? formatTime12Hour(interval.endedAt)
                    : t('pauseIntervals.inProgress')}
                  {' · '}
                  {formatPauseDurationLabel(interval.durationSeconds)}
                </p>
              </li>
            );
          })}
        </ul>
      ) : null}

      <div className={`grid gap-2 ${summaryCols}`}>
        <div className="rounded-xl border border-border bg-muted/30 px-3 py-2">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {t('pauseIntervals.totalLunch')}
          </p>
          <p className="text-sm font-semibold text-foreground">
            {formatPauseDurationLabel(lunchTotal)}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-muted/30 px-3 py-2">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {t('pauseIntervals.totalBreak')}
          </p>
          <p className="text-sm font-semibold text-foreground">
            {formatPauseDurationLabel(breakTotal)}
          </p>
        </div>
        {hasAdmin ? (
          <div className="rounded-xl border-violet-200/80 bg-violet-50 px-3 py-2 dark:border-violet-800/40 dark:bg-violet-950/30">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              {t('pauseIntervals.totalAdmin', {
                defaultValue: 'Total Admin'
              })}
            </p>
            <p className="text-sm font-semibold text-foreground">
              {formatPauseDurationLabel(adminTotal)}
            </p>
          </div>
        ) : null}
        {extTotal > 0 ? (
          <div className="rounded-xl border border-amber-400/50 bg-amber-50/50 px-3 py-2">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              {t('pauseIntervals.totalExternal', {
                defaultValue: 'Total 2:1 Ext'
              })}
            </p>
            <p className="text-sm font-semibold text-foreground">
              {formatPauseDurationLabel(extTotal)}
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default PauseIntervalsPanel;
