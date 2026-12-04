import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FC,
  type MouseEvent,
  type ReactNode
} from 'react';

import clsx from 'clsx';
import moment from 'moment';
import 'moment-timezone';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { createPortal } from 'react-dom';
import {
  Controller,
  type Control,
  type FieldValues,
  type Path
} from 'react-hook-form';

import { getPreferredTimezone } from '@/helper/preferredTimezone';
import Icon from '@/lib/Common/Icon';

interface TimeSelectProps<TFieldValues extends FieldValues> {
  label?: string;
  parentClassName?: string;
  placeholder?: string;
  value?: Date | null | string;
  onChange?: (time: string) => void;
  labelClassName?: string;
  className?: string;
  timeIntervals?: number;
  error?: string;
  errorClass?: string;
  isDisabled?: boolean;
  isClearable?: boolean;
  name?: Path<TFieldValues>;
  control?: Control<TFieldValues>;
  filterTime?: (time: Date) => boolean;
  isISOString?: boolean;
  injectTimes?: Date[];
  isRequired?: boolean;
  isLoading?: boolean;
  minDate?: Date;
  maxDate?: Date;
  minTime?: Date;
  maxTime?: Date;
  timezone?: string;
  portalId?: string;
  scrollIntoViewOnOpen?: boolean;
}

const formatTimeKey = (date: Date | null | undefined): string | null =>
  date ? moment(date).format('HH:mm') : null;

const isTimeOnlyValue = (
  timeValue: string | Date | null | undefined
): boolean =>
  typeof timeValue === 'string' && moment(timeValue, 'HH:mm', true).isValid();

const parseTimeValue = (timeValue: string | Date | null | undefined) => {
  if (!timeValue) return null;
  if (timeValue instanceof Date) return timeValue;

  const hhmm = moment(timeValue, 'HH:mm', true);
  if (hhmm.isValid()) {
    const parsed = new Date();
    parsed.setHours(hhmm.hours(), hhmm.minutes(), 0, 0);
    return parsed;
  }

  const parsedTime = moment(timeValue);
  return parsedTime.isValid() ? parsedTime.toDate() : null;
};

export const TimeSelect = <TFieldValues extends FieldValues>({
  error,
  errorClass,
  label,
  parentClassName,
  placeholder = 'Select time',
  value,
  onChange,
  labelClassName,
  className,
  timeIntervals = 15,
  isDisabled = false,
  name,
  isClearable = false,
  filterTime,
  minDate,
  maxDate,
  minTime,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  isLoading: _isLoading,
  maxTime,
  injectTimes = [],
  isISOString = true,
  isRequired = false,
  control,
  timezone = getPreferredTimezone(),
  portalId,
  scrollIntoViewOnOpen = false,
  ...restProps
}: TimeSelectProps<TFieldValues>) => {
  const { onCalendarOpen: onCalendarOpenFromParent, ...pickerRest } =
    restProps as typeof restProps & { onCalendarOpen?: () => void };
  const datePickerRef = useRef<DatePicker | null>(null);
  const [startDate, setStartDate] = useState<Date | null>(
    parseTimeValue(value)
  );
  const [injectedTimes, setInjectedTimes] = useState<Date[]>(injectTimes);

  useEffect(() => {
    const parsed = parseTimeValue(value);
    setStartDate((current) => {
      if (formatTimeKey(parsed) === formatTimeKey(current)) return current;
      return parsed;
    });
  }, [value]);

  useEffect(() => {
    if (!startDate || isDisabled) return;
    const minutes = moment(startDate).minutes();
    if (minutes % timeIntervals !== 0) {
      setInjectedTimes((prevTimes) => {
        const existingTimes = prevTimes.map((time) =>
          moment(time).format('HH:mm')
        );
        const newTime = moment(startDate).format('HH:mm');
        if (!existingTimes.includes(newTime)) {
          return [...prevTimes, startDate];
        }
        return prevTimes;
      });
    }
  }, [startDate, timeIntervals, isDisabled]);

  const openPicker = useCallback(() => {
    if (isDisabled || !datePickerRef.current) return;
    datePickerRef.current.setOpen(true);
    datePickerRef.current.setFocus();
  }, [isDisabled]);

  const handleIconClick = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    openPicker();
  };

  const handleDateChange = (date: Date | null) => {
    if (isDisabled) return;

    if (!date) {
      setStartDate(null);
      onChange?.('');
      return;
    }

    const utcDate = toUtcDate(date);
    const timeString =
      isISOString && utcDate
        ? moment(utcDate).toISOString()
        : moment(date).format('HH:mm');

    onChange?.(timeString);
    setStartDate(isISOString ? utcDate : date);
  };

  const toDisplayDate = useCallback(
    (date?: Date | null) => {
      if (!date) return null;
      const m = moment.utc(date).tz(timezone);
      return new Date(
        m.year(),
        m.month(),
        m.date(),
        m.hour(),
        m.minute(),
        m.second(),
        m.millisecond()
      );
    },
    [timezone]
  );

  const toUtcDate = useCallback(
    (date: Date | null) => {
      if (!date) return null;
      const m = moment.tz(
        {
          year: date.getFullYear(),
          month: date.getMonth(),
          day: date.getDate(),
          hour: date.getHours(),
          minute: date.getMinutes(),
          second: date.getSeconds(),
          millisecond: date.getMilliseconds()
        },
        timezone
      );
      return m.utc().toDate();
    },
    [timezone]
  );

  const inputWrapperRef = useRef<HTMLDivElement | null>(null);

  const dropdownWidth = useCallback(() => {
    if (!inputWrapperRef.current) return;

    const width = inputWrapperRef.current.getBoundingClientRect().width;

    document.documentElement.style.setProperty(
      '--time-picker-width',
      `${width}px`
    );
  }, []);

  const scrollFirstSelectableTimeIntoView = useCallback(() => {
    requestAnimationFrame(() => {
      const list = document.querySelector(
        '.time_picker_parent .react-datepicker__time-list'
      );
      const first = list?.querySelector<HTMLElement>(
        '.react-datepicker__time-list-item:not(.react-datepicker__time-list-item--disabled)'
      );
      first?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    });
  }, []);

  const syncEmptyTimeState = useCallback(() => {
    requestAnimationFrame(() => {
      const list = document.querySelector(
        '.time_picker_parent .react-datepicker__time-list'
      );
      if (!list) return;

      list
        .querySelectorAll('[data-time-picker-empty="true"]')
        .forEach((node) => node.remove());

      const selectable = list.querySelectorAll(
        '.react-datepicker__time-list-item:not(.react-datepicker__time-list-item--disabled)'
      );
      if (selectable.length > 0) return;

      const emptyItem = document.createElement('li');
      emptyItem.dataset.timePickerEmpty = 'true';
      emptyItem.className =
        'react-datepicker__time-list-item react-datepicker__time-list-item--disabled';
      emptyItem.textContent = 'No times available';
      list.appendChild(emptyItem);
    });
  }, []);

  const popperContainer = useCallback<FC<{ children?: ReactNode }>>(
    ({ children }) => {
      const portalRoot = portalId
        ? document.getElementById(portalId)
        : document.body;
      return createPortal(children, portalRoot ?? document.body);
    },
    [portalId]
  );

  const handleCalendarOpen = useCallback(
    (hasSelectedTime: boolean) => {
      dropdownWidth();
      if (scrollIntoViewOnOpen && datePickerRef.current?.input) {
        datePickerRef.current.input.scrollIntoView({
          block: 'center',
          behavior: 'auto'
        });
      }
      syncEmptyTimeState();
      if (!hasSelectedTime) {
        scrollFirstSelectableTimeIntoView();
      }
      onCalendarOpenFromParent?.();
    },
    [
      dropdownWidth,
      onCalendarOpenFromParent,
      scrollFirstSelectableTimeIntoView,
      scrollIntoViewOnOpen,
      syncEmptyTimeState
    ]
  );

  useEffect(() => {
    if (!inputWrapperRef.current) return;

    const observer = new ResizeObserver(() => {
      dropdownWidth();
    });

    observer.observe(inputWrapperRef.current);

    return () => observer.disconnect();
  }, [dropdownWidth]);

  const pickerClassName = clsx(
    'min-h-50px w-full truncate rounded-14px border border-solid border-border bg-input-background px-4 py-3 pr-10 text-sm text-foreground placeholder:text-muted-foreground focus:outline-1 focus:outline-primary sm:text-base',
    className,
    error ? 'border-red-500! focus:outline-0!' : '',
    isDisabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
  );

  const sharedPickerProps = {
    ...pickerRest,
    // react-datepicker's props are a union discriminated on these two; pinning
    // them picks the single-date variant whose `onChange` takes one `Date`.
    selectsRange: undefined,
    selectsMultiple: undefined,
    showTimeSelect: true as const,
    showTimeSelectOnly: true as const,
    timeIntervals,
    injectTimes: injectedTimes,
    timeCaption: 'Time',
    isClearable,
    filterTime,
    showPopperArrow: false,
    dateFormat: 'h:mm aa' as const,
    className: pickerClassName,
    wrapperClassName: 'w-full',
    placeholderText: placeholder,
    popperClassName: 'time_picker_parent',
    popperContainer,
    popperPlacement: 'bottom-start' as const,
    popperProps: { strategy: 'fixed' as const },
    disabled: isDisabled,
    clearButtonClassName: 'right-8!',
    autoComplete: 'off' as const,
    shouldCloseOnSelect: true,
    onInputClick: openPicker
  };

  return (
    <div className={clsx('w-full', parentClassName)}>
      <div className="flex flex-col gap-2">
        {label && (
          <label
            htmlFor="time-picker"
            className={clsx('fieldLabelRG', labelClassName)}
          >
            {label}
            {isRequired && <span className="text-red-500 font-medium">*</span>}
          </label>
        )}
        <div ref={inputWrapperRef} className="relative w-full">
          {name && control ? (
            <Controller
              name={name}
              control={control}
              render={({
                field: { onChange: onChangeCallback, value: fieldValue },
                fieldState: { error: fieldError }
              }) => (
                <DatePicker
                  {...sharedPickerProps}
                  selected={fieldValue ? toDisplayDate(fieldValue) : null}
                  {...(minDate && {
                    minDate: toDisplayDate(minDate) ?? undefined
                  })}
                  {...(maxDate && {
                    maxDate: toDisplayDate(maxDate) ?? undefined
                  })}
                  {...(minTime && {
                    minTime: toDisplayDate(minTime) ?? undefined
                  })}
                  {...(maxTime && {
                    maxTime: toDisplayDate(maxTime) ?? undefined
                  })}
                  onChange={(val: Date | null) => {
                    const utcDate = toUtcDate(val);
                    const valueToSet =
                      isISOString && utcDate
                        ? moment(utcDate).toISOString()
                        : utcDate;
                    onChangeCallback(valueToSet);
                    handleDateChange(val);
                  }}
                  name={name}
                  ref={datePickerRef}
                  onCalendarOpen={() => handleCalendarOpen(Boolean(fieldValue))}
                  className={clsx(
                    pickerClassName,
                    fieldError ? 'border-red-500! focus:outline-0!' : ''
                  )}
                />
              )}
            />
          ) : (
            <DatePicker
              {...sharedPickerProps}
              selected={
                isISOString && !isTimeOnlyValue(value)
                  ? toDisplayDate(startDate)
                  : startDate
              }
              {...(minDate && {
                minDate:
                  (isISOString ? toDisplayDate(minDate) : minDate) ?? undefined
              })}
              {...(maxDate && {
                maxDate:
                  (isISOString ? toDisplayDate(maxDate) : maxDate) ?? undefined
              })}
              {...(minTime && {
                minTime:
                  (isISOString ? toDisplayDate(minTime) : minTime) ?? undefined
              })}
              {...(maxTime && {
                maxTime:
                  (isISOString ? toDisplayDate(maxTime) : maxTime) ?? undefined
              })}
              onChange={(val: Date | null) => handleDateChange(val)}
              name={name}
              ref={datePickerRef}
              onCalendarOpen={() => handleCalendarOpen(Boolean(startDate))}
            />
          )}
          <div
            onMouseDown={handleIconClick}
            className={clsx(
              'absolute right-3 top-2/4 -translate-y-2/4 z-10',
              isDisabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
            )}
          >
            <Icon
              name="timer"
              className="text-muted-foreground icon-wrapper w-18px h-18px"
            />
          </div>
        </div>
      </div>
      {error && (
        <p className={`helper__text text-red-500 text-xs mt-1.5 ${errorClass}`}>
          {error}
        </p>
      )}
    </div>
  );
};

export default TimeSelect;
