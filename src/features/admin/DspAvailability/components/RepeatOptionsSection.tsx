import { useMemo } from 'react';

import { getStartOfToday, isDateOnOrAfterToday } from '@helper/dateUtils';
import CustomDateRangePicker from '@lib/Common/CustomDateRangePicker';

import { toAvailabilityDateKey } from '../utils/availabilityHelpers';
import { dspAvailabilityTokens } from '../utils/dspAvailabilityTokens';

type Props = {
  startDate: string;
  endDate: string;
  onRangeChange: (startDate: string, endDate: string) => void;
};

const parseDateKey = (value?: string) =>
  value ? new Date(`${value}T12:00:00`) : null;

function formatDisplayRangeDate(dateKey: string | Date): string {
  const date =
    typeof dateKey === 'string' ? new Date(`${dateKey}T12:00:00`) : dateKey;
  if (Number.isNaN(date.getTime())) return '';

  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec'
  ];

  const weekday = weekdays[date.getDay()];
  const day = date.getDate();
  const month = months[date.getMonth()];
  const year = date.getFullYear();

  return `${weekday}, ${day} ${month} ${year}`;
}

export default function RepeatOptionsSection({
  startDate,
  endDate,
  onRangeChange
}: Props) {
  const todayStart = useMemo(() => getStartOfToday(), []);

  const rangeText = useMemo(() => {
    if (!startDate || !endDate) return null;

    const start = parseDateKey(startDate);
    const end = parseDateKey(endDate);
    if (
      start &&
      end &&
      !Number.isNaN(start.getTime()) &&
      !Number.isNaN(end.getTime())
    ) {
      return `${formatDisplayRangeDate(start)} – ${formatDisplayRangeDate(end)}`;
    }

    return null;
  }, [startDate, endDate]);

  return (
    <div className={dspAvailabilityTokens.repeatSection}>
      <h2 className={dspAvailabilityTokens.cardTitle}>
        Custom Date Range{' '}
        <span className="text-sm font-normal text-muted-foreground">
          (optional)
        </span>
      </h2>

      <div className={dspAvailabilityTokens.repeatPanel}>
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_1.2fr] md:items-start">
          <CustomDateRangePicker
            label="Date Range"
            startDate={parseDateKey(startDate)}
            endDate={parseDateKey(endDate)}
            onApply={({ startDate: nextStart, endDate: nextEnd }) => {
              if (!nextStart || !nextEnd) return;
              if (!isDateOnOrAfterToday(nextStart)) return;
              if (!isDateOnOrAfterToday(nextEnd)) return;
              const nextStartKey = toAvailabilityDateKey(nextStart);
              const nextEndKey = toAvailabilityDateKey(nextEnd);
              if (nextEndKey <= nextStartKey) return;
              onRangeChange(nextStartKey, nextEndKey);
            }}
            onClear={() => onRangeChange('', '')}
            placeholderText="Select date range"
            minDate={todayStart}
            filterDate={isDateOnOrAfterToday}
            isClearable
            showShortcuts={false}
            parentClassName="!gap-1 w-full"
          />
          <p className="text-sm text-muted-foreground md:pt-8">
            Leave blank to use the weekly schedule as the default availability
            every week. When set, availability applies only within this
            timeframe.
          </p>
        </div>

        {rangeText ? (
          <div className="mt-4 border-t border-border/40 pt-3 text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">
              Selectable range:
            </span>
            <div className="mt-1.5">
              <span className="inline-flex items-center rounded-lg bg-primary/10 px-3 py-1.5 text-sm font-semibold text-primary">
                {rangeText}
              </span>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
