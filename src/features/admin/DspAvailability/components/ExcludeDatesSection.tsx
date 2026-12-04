import { useEffect, useMemo, useState } from 'react';

import CustomDatePicker from '@lib/Common/CustomDatePicker';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';

import { getStartOfToday, isDateOnOrAfterToday } from '@/helper/dateUtils';

import {
  getActiveWeekdaySet,
  isDateInAvailabilityRange,
  isSelectableExcludeDate,
  parseAvailabilityDateKey,
  resolveEffectiveAvailabilityRange,
  toAvailabilityDateKey
} from '../utils/availabilityHelpers';
import { dspAvailabilityTokens } from '../utils/dspAvailabilityTokens';

import type { AvailabilityDayPayload } from '@api/types/dspAvailability.dto';

type Props = {
  days: AvailabilityDayPayload[];
  startDate: string;
  endDate: string;
  excludeDates: string[];
  onChange: (dates: string[]) => void;
};

const formatDisplayDate = (dateKey: string) => {
  const parsed = parseAvailabilityDateKey(dateKey);
  if (!parsed) return dateKey;
  return parsed.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
};

const formatDisplayDateCompact = (dateKey: string) => {
  const parsed = parseAvailabilityDateKey(dateKey);
  if (!parsed) return dateKey;
  return parsed.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
};

export default function ExcludeDatesSection({
  days,
  startDate,
  endDate,
  excludeDates,
  onChange
}: Props) {
  const [isEnabled, setIsEnabled] = useState(false);

  const range = useMemo(
    () =>
      resolveEffectiveAvailabilityRange({
        startDate,
        endDate
      }),
    [startDate, endDate]
  );

  const activeWeekdays = useMemo(() => getActiveWeekdaySet(days), [days]);

  const selectedDates = useMemo(
    () =>
      excludeDates
        .map((date) => parseAvailabilityDateKey(date))
        .filter((date): date is Date => date instanceof Date),
    [excludeDates]
  );

  const minDate = range
    ? parseAvailabilityDateKey(range.startDate)
    : getStartOfToday();
  const maxDate = range ? parseAvailabilityDateKey(range.endDate) : null;
  const openToDate = selectedDates[0] ?? minDate ?? new Date();

  useEffect(() => {
    if (excludeDates.length > 0) {
      setIsEnabled(true);
    }
  }, [excludeDates]);

  const filterDate = (date: Date) => {
    if (!isDateOnOrAfterToday(date)) return false;
    if (!range) return true;
    return isSelectableExcludeDate(
      toAvailabilityDateKey(date),
      range,
      activeWeekdays
    );
  };

  const handleCalendarChange = (value: Date | Date[] | null) => {
    const nextDates = Array.isArray(value) ? value : value ? [value] : [];
    const normalized = nextDates
      .map((date) => toAvailabilityDateKey(date))
      .filter((date) => isSelectableExcludeDate(date, range, activeWeekdays));

    onChange([...new Set(normalized)].sort());
  };

  const handleEnableChange = (checked: boolean) => {
    setIsEnabled(checked);
    if (!checked) {
      onChange([]);
    }
  };

  const removeDate = (dateKey: string) => {
    onChange(excludeDates.filter((date) => date !== dateKey));
  };

  const multiSelectPickerProps = {
    selectsMultiple: true,
    selectedDates,
    openToDate,
    dayClassName: (date: Date) => {
      const dateKey = toAvailabilityDateKey(date);
      const isSelected = excludeDates.includes(dateKey);
      const isFuture = isDateOnOrAfterToday(date);
      const isSelectable = range
        ? isFuture &&
          isDateInAvailabilityRange(dateKey, range) &&
          activeWeekdays.has(date.getDay())
        : isFuture;

      return clsx(
        'mx-0.5! h-9! w-9! rounded-lg! text-sm! leading-9! inline-flex! items-center justify-center transition-colors',
        isSelected &&
          isSelectable &&
          'bg-primarybtn! text-white! font-semibold hover:bg-primarybtn! hover:text-white!',
        !isSelected &&
          isSelectable &&
          'font-medium text-foreground hover:bg-primary/10',
        !isSelectable &&
          'cursor-not-allowed text-muted-foreground/35 hover:bg-transparent'
      );
    }
  };

  return (
    <div className={dspAvailabilityTokens.excludeSection}>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <input
            id="exclude-dates-enabled"
            type="checkbox"
            checked={isEnabled}
            onChange={(event) => handleEnableChange(event.target.checked)}
            className="checkbox_icon h-[18px] w-[18px] shrink-0 cursor-pointer rounded"
          />
          <label
            htmlFor="exclude-dates-enabled"
            className={clsx(
              dspAvailabilityTokens.cardTitle,
              'cursor-pointer select-none'
            )}
          >
            Exclude Dates
          </label>
        </div>

        <p className="text-sm text-muted-foreground">
          Select dates when this DSP should not be scheduled. Past dates cannot
          be excluded. When no custom date range is set, any future date can be
          excluded. With a custom date range, only active availability days
          within that range can be excluded.
        </p>
      </div>

      {isEnabled ? (
        <div className="mt-4 flex flex-col gap-4">
          {range ? (
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1.5 text-sm">
              <Icon
                name="calendar"
                className="icon-wrapper h-4 w-4 shrink-0 text-primary"
              />
              <span className="text-muted-foreground">Selectable range:</span>
              <span className="font-semibold text-primary">
                {formatDisplayDate(range.startDate)} –{' '}
                {formatDisplayDate(range.endDate)}
              </span>
            </div>
          ) : (
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-muted/30 px-3 py-1.5 text-sm text-muted-foreground">
              <Icon name="calendar" className="icon-wrapper h-4 w-4 shrink-0" />
              Weekly schedule applies indefinitely. Select any future date to
              exclude.
            </div>
          )}

          <div className="grid gap-5 xl:grid-cols-[auto_minmax(0,1fr)] xl:items-start">
            <div className="w-fit max-w-full shrink-0 isolate overflow-hidden rounded-xl border border-border bg-card shadow-sm">
              <CustomDatePicker
                inline
                showIcon={false}
                showMonthDropdown={false}
                showYearDropdown={false}
                selected={null}
                onChange={
                  handleCalendarChange as (
                    date: Date | string | Date[] | null
                  ) => void
                }
                minDate={minDate ?? undefined}
                maxDate={maxDate ?? undefined}
                filterDate={filterDate}
                parentClassName={clsx(
                  '!gap-0 w-fit',
                  '[&_.react-datepicker]:inline-block! [&_.react-datepicker]:w-max! [&_.react-datepicker]:overflow-hidden [&_.react-datepicker]:rounded-xl [&_.react-datepicker]:border-0 [&_.react-datepicker]:bg-card',
                  '[&_.react-datepicker__month-container]:float-none! [&_.react-datepicker__month-container]:w-max! [&_.react-datepicker__month-container]:rounded-b-xl [&_.react-datepicker__month-container]:pb-2',
                  '[&_.react-datepicker__header]:m-0! [&_.react-datepicker__header]:border-0! [&_.react-datepicker__header]:bg-primarybtn! [&_.react-datepicker__header]:p-0! [&_.react-datepicker__header]:rounded-t-xl [&_.react-datepicker__header]:overflow-hidden',
                  '[&_.react-datepicker__header>div:first-child]:rounded-t-xl [&_.react-datepicker__header>div:first-child]:px-4',
                  '[&_.react-datepicker__header>div:nth-child(2)]:hidden',
                  '[&_.react-datepicker__day-names]:mb-1 [&_.react-datepicker__day-names]:flex [&_.react-datepicker__day-names]:justify-around [&_.react-datepicker__day-names]:px-2',
                  '[&_.react-datepicker__week]:flex [&_.react-datepicker__week]:justify-around [&_.react-datepicker__week]:px-2',
                  '[&_.react-datepicker__month]:my-2 [&_.react-datepicker__month]:mx-0',
                  '[&_.react-datepicker__day-name]:m-0! [&_.react-datepicker__day-name]:w-9! [&_.react-datepicker__day-name]:leading-9! [&_.react-datepicker__day-name]:text-muted-foreground [&_.react-datepicker__day-name]:font-medium',
                  '[&_.react-datepicker__day]:m-0! [&_.react-datepicker__day]:p-0!'
                )}
                calendarClassName="w-max! rounded-none! border-0! shadow-none! bg-card!"
                headerClassName="bg-primarybtn rounded-t-xl"
                {...multiSelectPickerProps}
              />
            </div>

            <div className="flex min-h-[160px] min-w-0 flex-col rounded-xl border border-border bg-muted/20 p-4 sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Icon
                    name="calendar"
                    className="icon-wrapper h-4 w-4 text-primary"
                  />
                  <p className="text-sm font-semibold text-foreground">
                    Selected exclude dates
                  </p>
                  {excludeDates.length > 0 ? (
                    <span className="inline-flex min-w-[24px] items-center justify-center rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-white">
                      {excludeDates.length}
                    </span>
                  ) : null}
                </div>
              </div>

              {excludeDates.length ? (
                <div className="grid max-h-[320px] grid-cols-2 gap-2 overflow-y-auto pr-1">
                  {excludeDates.map((dateKey) => (
                    <div
                      key={dateKey}
                      className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-primary/25 bg-primary/10 px-2.5 py-2"
                    >
                      <span
                        className="truncate text-xs font-semibold text-primary sm:text-sm"
                        title={formatDisplayDate(dateKey)}
                      >
                        {formatDisplayDateCompact(dateKey)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeDate(dateKey)}
                        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-primary transition-colors hover:bg-primary/15 hover:text-red"
                        aria-label={`Remove ${formatDisplayDate(dateKey)}`}
                      >
                        <Icon name="close" className="icon-wrapper h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card/60 px-4 py-8 text-center">
                  <Icon
                    name="calendar"
                    className="icon-wrapper mb-2 h-5 w-5 text-muted-foreground"
                  />
                  <p className="text-sm font-medium text-foreground">
                    No exclude dates selected
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Click future dates in the calendar to exclude them from
                    scheduling.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
