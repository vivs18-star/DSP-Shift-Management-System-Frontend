import { useMemo } from 'react';

import TimeEntryPauseIntervalsField from '@features/Caregiver/NewShift/components/TimeEntryPauseIntervalsField';
import {
  computeTimeEntryWorkedSeconds,
  getCrossPauseOverlapError,
  type TimeEntryPauseIntervalRow
} from '@features/Caregiver/NewShift/utils/timeEntryPauseIntervals';
import { formatTime12Hour } from '@helper/dateUtils';
import { CustomDatePicker } from '@lib/Common/CustomDatePicker';
import { useTranslation } from 'react-i18next';

type TimeEntryTimingSectionProps = {
  startedAt: string;
  endedAt: string;
  onStartedAtChange: (value: string) => void;
  onEndedAtChange: (value: string) => void;
  lunchRows: TimeEntryPauseIntervalRow[];
  breakRows: TimeEntryPauseIntervalRow[];
  onLunchRowsChange: (rows: TimeEntryPauseIntervalRow[]) => void;
  onBreakRowsChange: (rows: TimeEntryPauseIntervalRow[]) => void;
  startedAtError?: string;
  endedAtError?: string;
  disabled?: boolean;
};

const formatTimer = (totalSeconds: number): string => {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
};

export default function TimeEntryTimingSection({
  startedAt,
  endedAt,
  onStartedAtChange,
  onEndedAtChange,
  lunchRows,
  breakRows,
  onLunchRowsChange,
  onBreakRowsChange,
  startedAtError,
  endedAtError,
  disabled = false
}: TimeEntryTimingSectionProps) {
  const { t } = useTranslation('dsp');

  const workedSeconds = useMemo(
    () => computeTimeEntryWorkedSeconds(startedAt, endedAt, lunchRows),
    [startedAt, endedAt, lunchRows]
  );

  const crossOverlapErrorKey = useMemo(
    () =>
      startedAt && endedAt
        ? getCrossPauseOverlapError(lunchRows, breakRows, startedAt, endedAt)
        : null,
    [breakRows, endedAt, lunchRows, startedAt]
  );

  const crossOverlapMessage = crossOverlapErrorKey
    ? t(`timeEntry.messages.${crossOverlapErrorKey}`, {
        defaultValue: 'Lunch and break times cannot overlap.'
      })
    : undefined;

  return (
    <div className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div>
        <h4 className="text-sm font-semibold uppercase tracking-wider text-foreground">
          {t('timeEntry.timingTitle', { defaultValue: 'Shift timing' })}
        </h4>
        <p className="mt-1 text-xs text-muted-foreground">
          {t('timeEntry.timingHint', {
            defaultValue:
              'Enter when the shift started and ended. Add lunch and break details below if needed.'
          })}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2">
          <CustomDatePicker
            label={t('timeEntry.startTime', { defaultValue: 'Start time' })}
            selected={startedAt ? new Date(startedAt) : null}
            onChange={(value) =>
              onStartedAtChange(value ? new Date(value).toISOString() : '')
            }
            showTimeSelect
            disabled={disabled}
            isClearable
          />
          {startedAt ? (
            <p className="text-xs text-muted-foreground">
              {formatTime12Hour(startedAt)}
            </p>
          ) : null}
          {startedAtError ? (
            <p className="text-xs text-destructive">{startedAtError}</p>
          ) : null}
        </div>
        <div className="flex flex-col gap-2">
          <CustomDatePicker
            label={t('timeEntry.endTime', { defaultValue: 'End time' })}
            selected={endedAt ? new Date(endedAt) : null}
            onChange={(value) =>
              onEndedAtChange(value ? new Date(value).toISOString() : '')
            }
            showTimeSelect
            minDate={startedAt ? new Date(startedAt) : undefined}
            disabled={disabled}
            isClearable
          />
          {endedAt ? (
            <p className="text-xs text-muted-foreground">
              {formatTime12Hour(endedAt)}
            </p>
          ) : null}
          {endedAtError ? (
            <p className="text-xs text-destructive">{endedAtError}</p>
          ) : null}
        </div>
      </div>

      {startedAt && endedAt ? (
        <div className="flex flex-col items-center gap-0.5 rounded-xl border border-border bg-muted/30 p-3">
          <span className="text-sm font-semibold tabular-nums text-foreground">
            {formatTimer(workedSeconds)}
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {t('newShift.sections.worked')}
          </span>
          <span className="text-[10px] text-muted-foreground">
            {t('timeEntry.workedHint', {
              defaultValue: 'Shift duration minus lunch (breaks do not reduce worked time).'
            })}
          </span>
        </div>
      ) : null}

      <TimeEntryPauseIntervalsField
        title={t('timeEntry.lunchTitle', { defaultValue: 'Lunch' })}
        rows={lunchRows}
        onChange={onLunchRowsChange}
        shiftStartedAt={startedAt}
        shiftEndedAt={endedAt}
        sectionError={crossOverlapMessage}
        disabled={disabled}
      />

      <TimeEntryPauseIntervalsField
        title={t('timeEntry.breakTitle', { defaultValue: 'Break' })}
        rows={breakRows}
        onChange={onBreakRowsChange}
        shiftStartedAt={startedAt}
        shiftEndedAt={endedAt}
        sectionError={crossOverlapMessage}
        disabled={disabled}
      />
    </div>
  );
}
