import { useMemo } from 'react';

import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import { useTranslation } from 'react-i18next';

import {
  createEmptyPauseIntervalRow,
  getPauseIntervalRowErrors,
  type PauseIntervalValidationKey,
  type TimeEntryPauseIntervalRow
} from '@features/Caregiver/NewShift/utils/timeEntryPauseIntervals';

type TimeEntryPauseIntervalsFieldProps = {
  title: string;
  rows: TimeEntryPauseIntervalRow[];
  onChange: (rows: TimeEntryPauseIntervalRow[]) => void;
  shiftStartedAt?: string;
  shiftEndedAt?: string;
  sectionError?: string;
  disabled?: boolean;
};

export default function TimeEntryPauseIntervalsField({
  title,
  rows,
  onChange,
  shiftStartedAt = '',
  shiftEndedAt = '',
  sectionError,
  disabled = false
}: TimeEntryPauseIntervalsFieldProps) {
  const { t } = useTranslation('dsp');

  const rowErrors = useMemo(
    () =>
      shiftStartedAt && shiftEndedAt
        ? getPauseIntervalRowErrors(rows, shiftStartedAt, shiftEndedAt)
        : {},
    [rows, shiftStartedAt, shiftEndedAt]
  );

  const messageForKey = (key: PauseIntervalValidationKey) =>
    t(`timeEntry.messages.${key}`, {
      defaultValue:
        key === 'intervalPartial'
          ? 'Each entry must include both a start and end time.'
          : key === 'pauseEndBeforeStart'
            ? 'End time must be after start time.'
            : key === 'pauseOutsideShift'
              ? 'Times must fall within the shift start and end.'
              : key === 'pauseOverlap'
                ? 'Time ranges cannot overlap.'
                : 'Enter valid times.'
    });

  const updateRow = (
    id: string,
    patch: Partial<Pick<TimeEntryPauseIntervalRow, 'startTime' | 'endTime'>>
  ) => {
    onChange(
      rows.map((row) => (row.id === id ? { ...row, ...patch } : row))
    );
  };

  const removeRow = (id: string) => {
    const next = rows.filter((row) => row.id !== id);
    onChange(next.length > 0 ? next : [createEmptyPauseIntervalRow()]);
  };

  return (
    <div className="flex flex-col gap-3">
      <div>
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {t('timeEntry.intervalHint', {
            defaultValue:
              'Add one or more start/end time ranges. End time must be after start time.'
          })}
        </p>
      </div>

      {rows.map((row, index) => {
        const rowErrorKey = rowErrors[row.id];
        const rowError = rowErrorKey ? messageForKey(rowErrorKey) : undefined;

        return (
          <div key={row.id} className="flex flex-col gap-2">
            <div className="grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-[1fr_1fr_auto]">
              <InputField
                type="time"
                label={t('timeEntry.intervalStart', {
                  defaultValue: 'Start time'
                })}
                value={row.startTime}
                onChange={(event) =>
                  updateRow(row.id, { startTime: event.target.value })
                }
                isDisabled={disabled}
                error={rowError}
              />
              <InputField
                type="time"
                label={t('timeEntry.intervalEnd', { defaultValue: 'End time' })}
                value={row.endTime}
                onChange={(event) =>
                  updateRow(row.id, { endTime: event.target.value })
                }
                isDisabled={disabled}
                error={rowError}
              />
              <div className="flex items-end pb-1">
                <button
                  type="button"
                  onClick={() => removeRow(row.id)}
                  disabled={disabled || (rows.length === 1 && index === 0)}
                  className="rounded-md p-2 hover:bg-muted/80 disabled:opacity-40"
                  aria-label={t('timeEntry.removeInterval', {
                    defaultValue: 'Remove entry'
                  })}
                >
                  <Icon
                    name="close"
                    className="icon-wrapper h-4 w-4 text-muted-foreground"
                  />
                </button>
              </div>
            </div>
          </div>
        );
      })}

      <Button
        type="button"
        variant="outline"
        title={t('timeEntry.addInterval', { defaultValue: '+ Add entry' })}
        onClick={() => onChange([...rows, createEmptyPauseIntervalRow()])}
        isDisabled={disabled}
        parentClassName="self-start"
      />

      {sectionError ? (
        <p className="text-xs text-destructive">{sectionError}</p>
      ) : null}
    </div>
  );
}
