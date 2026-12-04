import { formatElapsedSeconds } from '@helper/dateUtils';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { computeElapsedSeconds } from './ElapsedTimer';
import { useNowTick } from './useNowTick';

type ShiftElapsedTimersProps = {
  shiftRunning: boolean;
  startedAt: string | null | undefined;
  endedAt: string | null | undefined;
  scheduledStartAt: string;
  scheduledEndAt: string;
  completedLunchSeconds: number;
  completedBreakSeconds: number;
  activeLunchStartedAt: string | null;
  activeBreakStartedAt: string | null;
};

function secondsSince(timestamp: string | null, nowMs: number): number {
  if (!timestamp) return 0;
  const start = new Date(timestamp).getTime();
  if (Number.isNaN(start)) return 0;
  return Math.max(0, Math.floor((nowMs - start) / 1000));
}

function progressPercent(params: {
  startedAt: string | null | undefined;
  endedAt: string | null | undefined;
  scheduledStartAt: string;
  scheduledEndAt: string;
  nowMs: number;
}): number {
  if (!params.startedAt) return 0;
  const startedMs = new Date(params.startedAt).getTime();
  if (Number.isNaN(startedMs)) return 0;
  if (params.endedAt) return 100;

  const schedStartMs = params.scheduledStartAt
    ? new Date(params.scheduledStartAt).getTime()
    : NaN;
  const schedEndMs = params.scheduledEndAt
    ? new Date(params.scheduledEndAt).getTime()
    : NaN;
  const hasSchedule =
    !Number.isNaN(schedStartMs) &&
    !Number.isNaN(schedEndMs) &&
    schedEndMs > schedStartMs;
  const totalMs = hasSchedule ? schedEndMs - schedStartMs : 8 * 60 * 60 * 1000;
  const elapsed = params.nowMs - startedMs;
  return Math.min(100, Math.max(0, (elapsed / totalMs) * 100));
}

/**
 * Progress bar + worked / lunch / break clocks. Ticks in isolation so the
 * parent New Shift form is not re-rendered every second.
 */
const ShiftElapsedTimers = ({
  shiftRunning,
  startedAt,
  endedAt,
  scheduledStartAt,
  scheduledEndAt,
  completedLunchSeconds,
  completedBreakSeconds,
  activeLunchStartedAt,
  activeBreakStartedAt
}: ShiftElapsedTimersProps) => {
  const { t } = useTranslation('dsp');
  const now = useNowTick(shiftRunning && !endedAt);

  const activeLunchSeconds = secondsSince(activeLunchStartedAt, now);
  const activeBreakSeconds = secondsSince(activeBreakStartedAt, now);
  const totalLunchSeconds = completedLunchSeconds + activeLunchSeconds;
  const totalBreakSeconds = completedBreakSeconds + activeBreakSeconds;
  const percent = progressPercent({
    startedAt,
    endedAt,
    scheduledStartAt,
    scheduledEndAt,
    nowMs: now
  });

  return (
    <>
      <div
        className="h-1.5 rounded-full bg-muted overflow-hidden"
        aria-hidden="true"
      >
        <div
          className="h-full bg-primary transition-[width] duration-1000 ease-linear"
          style={{ width: `${percent}%` }}
        />
      </div>

      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-3 divide-x divide-border rounded-xl border border-border bg-muted/30 dark:bg-background overflow-hidden">
          <div className="flex flex-col items-center gap-0.5 p-2.5 sm:p-3 min-w-0">
            <span className="text-sm sm:text-lg font-semibold text-foreground tabular-nums dark:text-dsp-link">
              {formatElapsedSeconds(
                computeElapsedSeconds({
                  startedAt,
                  endedAt,
                  deductSeconds: totalLunchSeconds,
                  nowMs: now
                })
              )}
            </span>
            <span className="text-[10px] sm:text-xs uppercase tracking-wider text-muted-foreground font-semibold">
              {t('newShift.sections.worked')}
            </span>
            <span className="text-[9px] sm:text-[10px] text-muted-foreground text-center leading-tight hidden xs:block">
              {t('newShift.sections.lunchExcludedBreaksIncluded')}
            </span>
          </div>
          <div className="flex flex-col items-center gap-0.5 p-2.5 sm:p-3 min-w-0">
            <span
              className={clsx(
                'text-sm sm:text-lg font-semibold tabular-nums',
                activeLunchStartedAt
                  ? 'text-amber-600 dark:text-amber-400 animate-pulse'
                  : totalLunchSeconds > 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-foreground'
              )}
            >
              {formatElapsedSeconds(totalLunchSeconds)}
            </span>
            <span className="text-[10px] sm:text-xs uppercase tracking-wider text-muted-foreground font-semibold">
              {t('newShift.sections.lunch')}
            </span>
            {activeLunchStartedAt ? (
              <span className="text-[9px] sm:text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                {t('newShift.sections.inProgress')}
              </span>
            ) : totalLunchSeconds > 0 ? (
              <span className="text-[9px] sm:text-[10px] text-muted-foreground">
                {t('newShift.sections.recorded')}
              </span>
            ) : null}
          </div>
          <div className="flex flex-col items-center gap-0.5 p-2.5 sm:p-3 min-w-0">
            <span
              className={clsx(
                'text-sm sm:text-lg font-semibold tabular-nums',
                activeBreakStartedAt
                  ? 'text-muted-foreground animate-pulse'
                  : 'text-muted-foreground'
              )}
            >
              {formatElapsedSeconds(totalBreakSeconds)}
            </span>
            <span className="text-[10px] sm:text-xs uppercase tracking-wider text-muted-foreground font-semibold">
              {t('newShift.sections.break')}
            </span>
            <span className="text-[9px] sm:text-[10px] text-muted-foreground text-center leading-tight hidden xs:block">
              {activeBreakStartedAt
                ? t('newShift.sections.timeRunning')
                : t('newShift.sections.breakKeepsWorkedTime')}
            </span>
            {activeBreakStartedAt && (
              <span className="text-[9px] sm:text-[10px] text-muted-foreground font-medium xs:hidden">
                {t('newShift.sections.running')}
              </span>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default ShiftElapsedTimers;

/** One-shot worked seconds for modals / handlers (no React state). */
export function getWorkedSecondsNow(params: {
  startedAt: string | null | undefined;
  endedAt?: string | null;
  completedLunchSeconds: number;
  activeLunchStartedAt: string | null;
}): number {
  const now = Date.now();
  const lunch =
    params.completedLunchSeconds +
    secondsSince(params.activeLunchStartedAt, now);
  return computeElapsedSeconds({
    startedAt: params.startedAt,
    endedAt: params.endedAt,
    deductSeconds: lunch,
    nowMs: now
  });
}
