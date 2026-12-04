import Button from '@lib/Common/Button';
import CustomDatePicker from '@lib/Common/CustomDatePicker';
import InputField from '@lib/Common/Input';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import clsx from 'clsx';
import { format } from 'date-fns';

import type { ShiftScheduleRecurrence } from '@api/types/shiftSchedule.dto';

const DAY_LABELS = [
  { value: 0, label: 'Sun' },
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' }
];

const FREQUENCY_OPTIONS: OptionTypeGlobal[] = [
  { value: 'WEEKLY', label: 'Weekly' },
  { value: 'BIWEEKLY', label: 'Biweekly' },
  { value: 'DAILY', label: 'Daily' },
  { value: 'EVERY_N_DAYS', label: 'Every N days' }
];

const parseDateKey = (dateKey: string): Date | null =>
  dateKey ? new Date(`${dateKey}T12:00:00`) : null;

const toDateKey = (date: Date | string): string => {
  const d = date instanceof Date ? date : new Date(date);
  return format(d, 'yyyy-MM-dd');
};

type Props = {
  value: ShiftScheduleRecurrence;
  onChange: (next: ShiftScheduleRecurrence) => void;
};

export default function RecurrenceBuilder({ value, onChange }: Props) {
  const showDays =
    value.frequency === 'WEEKLY' || value.frequency === 'BIWEEKLY';

  const toggleDay = (day: number) => {
    const set = new Set(value.daysOfWeek ?? []);
    if (set.has(day)) set.delete(day);
    else set.add(day);
    onChange({ ...value, daysOfWeek: [...set].sort() });
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="mb-2 block text-sm font-medium text-muted-foreground">
          Frequency
        </label>
        <Select
          options={FREQUENCY_OPTIONS}
          value={
            FREQUENCY_OPTIONS.find((opt) => opt.value === value.frequency) ??
            null
          }
          onChange={(val) => {
            const option = val as OptionTypeGlobal | null;
            if (!option) return;
            onChange({
              ...value,
              frequency: option.value as ShiftScheduleRecurrence['frequency']
            });
          }}
          parentClassName="!gap-0 w-full"
          portalRootId={true}
        />
      </div>

      {value.frequency === 'EVERY_N_DAYS' ? (
        <InputField
          label="Interval (days)"
          type="number"
          min={1}
          value={value.interval}
          onChange={(e) =>
            onChange({ ...value, interval: Number(e.target.value) || 1 })
          }
        />
      ) : null}

      {showDays ? (
        <div>
          <p className="mb-2 text-sm font-medium text-muted-foreground">
            Days of week
          </p>
          <div className="flex gap-1">
            {DAY_LABELS.map((d) => {
              const active = (value.daysOfWeek ?? []).includes(d.value);
              return (
                <Button
                  key={d.value}
                  type="button"
                  variant={active ? 'filled' : 'outline'}
                  title={d.label}
                  onClick={() => toggleDay(d.value)}
                  parentClassName="flex-1"
                  className={clsx(
                    'w-full px-1! py-1.5! text-xs!',
                    !active && 'bg-background'
                  )}
                />
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-4">
        <CustomDatePicker
          label="Start date"
          selected={parseDateKey(value.startDate)}
          onChange={(date) =>
            onChange({ ...value, startDate: toDateKey(date) })
          }
          dateFormat="MM/dd/yyyy"
          parentClassName="w-full"
        />
        <CustomDatePicker
          label="End date"
          selected={parseDateKey(value.endDate)}
          onChange={(date) => onChange({ ...value, endDate: toDateKey(date) })}
          dateFormat="MM/dd/yyyy"
          parentClassName="w-full"
        />
      </div>
    </div>
  );
}
