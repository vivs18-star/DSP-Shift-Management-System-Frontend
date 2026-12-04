import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react';

import { flip, offset, shift } from '@floating-ui/react';
import clsx from 'clsx';
import { enGB } from 'date-fns/locale';
import moment from 'moment-timezone';
import DatePicker from 'react-datepicker';
import { createPortal } from 'react-dom';
import {
  components as reactSelectComponents,
  type MenuListProps,
  type StylesConfig
} from 'react-select';
import 'react-datepicker/dist/react-datepicker.css';

import { toUtcIsoFromPreferredLocalParts } from '@/helper/dateUtils';
import { getPreferredTimezone } from '@/helper/preferredTimezone';

import Icon, { IconNameType } from '../Icon';
import Select from '../Select';

/** Earliest year shown when a picker does not pass `minDate` or `maxAge`. */
export const DATE_PICKER_MIN_YEAR = 2000;
/** Extra years beyond today when a picker does not pass `maxDate` (expirations, etc.). */
export const DATE_PICKER_FUTURE_YEARS = 50;

export const getDatePickerMinDate = (): Date =>
  new Date(DATE_PICKER_MIN_YEAR, 0, 1);

export const getDatePickerMaxFutureDate = (): Date => {
  const year = new Date().getFullYear() + DATE_PICKER_FUTURE_YEARS;
  return new Date(year, 11, 31);
};

const DatePickerYearMenuList = (
  props: MenuListProps<{ label: string; value: number }, false>
) => {
  const listRef = useRef<HTMLDivElement | null>(null);

  const setInnerRef = (node: HTMLDivElement | null) => {
    listRef.current = node;
    const { innerRef } = props;
    if (typeof innerRef === 'function') {
      innerRef(node);
    } else if (innerRef) {
      innerRef.current = node;
    }
  };

  useLayoutEffect(() => {
    const list = listRef.current;
    const selected = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!list || !selected) return;
    const selectedOffset =
      selected.getBoundingClientRect().top -
      list.getBoundingClientRect().top +
      list.scrollTop;
    list.scrollTop = Math.max(
      0,
      selectedOffset - list.clientHeight / 2 + selected.clientHeight / 2
    );
  }, []);

  return <reactSelectComponents.MenuList {...props} innerRef={setInnerRef} />;
};

/** Month/year selects sit inside a transformed floating calendar; menu must portal to body. */
const DATE_PICKER_HEADER_SELECT_STYLES: StylesConfig<
  { label: string; value: number },
  false
> = {
  control: () => ({
    minHeight: '36px',
    borderRadius: '8px',
    '& > div': {
      minHeight: '36px'
    }
  }),
  menuPortal: (base) => ({
    ...base,
    zIndex: 10060
  })
};

/** react-datepicker reports range selections as `[start, end]`, either side nullable. */
export type DateRangeValue = [Date | null, Date | null];

interface CustomDatePickerBaseProps {
  minDate?: Date;
  maxDate?: Date;
  filterDate?: (date: Date) => boolean;
  dateFormat?: string;
  placeholderText?: string;
  showTimeSelect?: boolean;
  showMonthDropdown?: boolean;
  showYearDropdown?: boolean;
  scrollableYearDropdown?: boolean;
  dropdownMode?: 'scroll' | 'select';
  className?: string;
  isClearable?: boolean;
  disabled?: boolean;
  name?: string;
  id?: string;
  error?: string;
  inline?: boolean;
  label?: string;
  labelClassName?: string;
  isRequired?: boolean;
  parentClassName?: string;
  iconClassName?: string;
  icons?: IconNameType;
  showIcon?: boolean;
  headerClassName?: string;
  legendIndicator?: boolean;
  placement?: 'bottom-start' | 'bottom-end' | 'top-start' | 'top-end';
  maxAge?: number;
  portalRootId?: string;
  onMonthChange?: (date?: Date | string) => void;
  timeIntervals?: number;
  timeCaption?: string;
  calendarClassName?: string;
  onCalendarOpen?: () => void;
  onCalendarClose?: () => void;
  /** Scrolls the input into view when the calendar opens (helps stacked forms). */
  scrollIntoViewOnOpen?: boolean;
  /**
   * Prefer opening below the input (avoids overlapping fields above in dense forms).
   * Falls back to top only when there is not enough space below.
   */
  preferOpenBelow?: boolean;
  /** Range mode only — the highlighted span. */
  startDate?: Date | null;
  endDate?: Date | null;
  showTimeInput?: boolean;
}

/** In range mode the picker emits a `[start, end]` tuple instead of a single date. */
export type CustomDatePickerProps = CustomDatePickerBaseProps &
  (
    | {
        selectsRange?: false;
        selected: Date | string | null;
        onChange: (date: Date | string) => void;
      }
    | {
        selectsRange: true;
        /** Range mode tracks the span through `startDate`/`endDate` instead. */
        selected?: Date | string | null;
        onChange: (dates: DateRangeValue) => void;
      }
  );

type SelectOption = { label: string; value: number };

export const toPreferredTimezonePickerDate = (value: Date | string): Date => {
  const preferredDate = moment.utc(value).tz(getPreferredTimezone());
  return new Date(
    preferredDate.year(),
    preferredDate.month(),
    preferredDate.date(),
    preferredDate.hour(),
    preferredDate.minute(),
    preferredDate.second(),
    preferredDate.millisecond()
  );
};

export const toUtcIsoFromPickerDate = (date: Date): string => {
  const dateYmd = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-');
  const timeHm = [
    String(date.getHours()).padStart(2, '0'),
    String(date.getMinutes()).padStart(2, '0')
  ].join(':');

  return toUtcIsoFromPreferredLocalParts(dateYmd, timeHm);
};

export const CustomDatePicker = React.forwardRef<
  HTMLDivElement,
  CustomDatePickerProps
>(
  (
    {
      selected,
      onChange,
      minDate,
      maxDate,
      dateFormat = 'MM/dd/yyyy',
      placeholderText = 'Select date',
      showTimeSelect = false,
      showMonthDropdown = true,
      showYearDropdown = true,
      scrollableYearDropdown = false,
      dropdownMode = 'scroll',
      className,
      isClearable = false,
      disabled = false,
      name,
      id,
      error,
      inline,
      label,
      labelClassName,
      isRequired,
      parentClassName,
      iconClassName,
      icons = 'calendarDays',
      showIcon = true,
      headerClassName,
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      legendIndicator: _legendIndicator = false,
      placement = 'bottom-start',
      maxAge,
      onMonthChange,
      portalRootId = '',
      timeIntervals = 30,
      timeCaption = 'Time',
      calendarClassName,
      onCalendarOpen: onCalendarOpenProp,
      onCalendarClose: onCalendarCloseProp,
      preferOpenBelow = false,
      selectsRange,
      startDate,
      endDate,
      showTimeInput = false,
      ...props
    },
    ref
  ) => {
    const months = [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December'
    ];

    const yearOptions = React.useMemo(() => {
      const currentYear = new Date().getFullYear();
      const minYear = minDate
        ? minDate.getFullYear()
        : maxAge
          ? currentYear - maxAge
          : DATE_PICKER_MIN_YEAR;
      const maxYear = maxDate
        ? maxDate.getFullYear()
        : currentYear + DATE_PICKER_FUTURE_YEARS;
      const startYear = Math.min(minYear, maxYear);
      const endYear = Math.max(minYear, maxYear);

      return Array.from({ length: endYear - startYear + 1 }, (_, i) => {
        const year = startYear + i;
        return { label: year.toString(), value: year };
      });
    }, [minDate, maxDate, maxAge]);

    const [isCalendarOpen, setIsCalendarOpen] = useState(false);
    const datePickerRef = useRef<DatePicker>(null!);
    const containerRef = useRef<HTMLDivElement>(null);
    const [, setCalendarWidth] = useState<number | undefined>(undefined);

    const popperProps = useMemo(
      () =>
        preferOpenBelow
          ? {
              strategy: 'fixed' as const,
              middleware: [
                offset(12),
                flip({
                  fallbackPlacements: ['bottom-start', 'bottom-end'],
                  padding: 16
                }),
                shift({ padding: 8, crossAxis: true })
              ]
            }
          : { strategy: 'fixed' as const },
      [preferOpenBelow]
    );

    const handleCalendarOpen = useCallback(() => {
      setIsCalendarOpen(true);
      onCalendarOpenProp?.();
    }, [onCalendarOpenProp]);

    const handleCalendarClose = useCallback(() => {
      setIsCalendarOpen(false);
      onCalendarCloseProp?.();
    }, [onCalendarCloseProp]);

    const handleIconClick = (event: React.MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (disabled) return;
      datePickerRef.current?.setOpen(true);
    };

    const handleInputClick = () => {
      if (disabled) return;
      datePickerRef.current?.setOpen(true);
    };

    const [dynamicPlacement, setDynamicPlacement] = useState<
      'bottom-start' | 'bottom-end' | 'top-start' | 'top-end'
    >(placement);

    useEffect(() => {
      if (datePickerRef.current) {
        const rect = datePickerRef.current.input?.getBoundingClientRect();
        const modalParent = document.querySelector('.modal-parent');

        let availableRightSpace = window.innerWidth - (rect?.right ?? 0);
        let availableLeftSpace = rect?.left ?? 0;

        if (modalParent) {
          const modalRect = modalParent.getBoundingClientRect();
          availableRightSpace = modalRect.right - (rect?.right ?? 0);
          availableLeftSpace = (rect?.left ?? 0) - modalRect.left;
        }

        // Adjust width calculation for side-by-side layout
        const requiredWidth = showTimeSelect ? 500 : selectsRange ? 532 : 300;

        if (availableRightSpace < requiredWidth) {
          setDynamicPlacement('bottom-end');
        } else if (availableLeftSpace < requiredWidth) {
          setDynamicPlacement('bottom-start');
        } else {
          setDynamicPlacement(placement);
        }
      }
    }, [placement, showTimeSelect, selectsRange]);

    const popperContainer:
      | React.FC<{ children?: React.ReactNode }>
      | undefined =
      typeof document !== 'undefined'
        ? ({ children }) => {
            const portalRoot =
              portalRootId && portalRootId !== 'body'
                ? (document.getElementById(portalRootId) ?? document.body)
                : document.body;
            return createPortal(children, portalRoot);
          }
        : undefined;

    useEffect(() => {
      if (containerRef.current) {
        const inputEl = containerRef.current.querySelector('input');
        if (inputEl) {
          // Set wider calendar width when time picker is enabled
          const baseWidth = inputEl.offsetWidth;
          if (window.innerWidth < 640) {
            // Mobile
            setCalendarWidth(
              showTimeSelect ? Math.max(baseWidth, 250) : baseWidth
            );
          } else {
            // Tablet/Desktop
            setCalendarWidth(
              showTimeSelect ? Math.max(baseWidth, 480) : baseWidth
            );
          }
        }
      }
    }, [showTimeSelect]);

    const isRangePicker = selectsRange === true;
    const usesPreferredTimezoneTime = showTimeSelect || showTimeInput;

    const pickerSelected = selected
      ? usesPreferredTimezoneTime
        ? toPreferredTimezonePickerDate(selected)
        : selected instanceof Date
          ? selected
          : new Date(selected)
      : null;
    const pickerMinDate =
      usesPreferredTimezoneTime && minDate
        ? toPreferredTimezonePickerDate(minDate)
        : minDate;
    const pickerMaxDate =
      usesPreferredTimezoneTime && maxDate
        ? toPreferredTimezonePickerDate(maxDate)
        : maxDate;

    /** The props union guarantees the caller's handler matches the mode in use. */
    const emitChange = onChange as (
      value: Date | string | DateRangeValue
    ) => void;

    const handlePickerChange = (date: Date | DateRangeValue | null) => {
      if (Array.isArray(date)) {
        emitChange(date);
        return;
      }
      if (!date) {
        emitChange(date as unknown as Date);
        return;
      }
      emitChange(
        usesPreferredTimezoneTime ? toUtcIsoFromPickerDate(date) : date
      );
    };

    return (
      <>
        <div ref={ref} className={clsx('datepickerRG w-full', parentClassName)}>
          {label && (
            <label
              className={clsx(
                'flex items-center gap-1 text-muted-foreground text-sm font-medium mb-2 leading-5',
                labelClassName
              )}
            >
              {label}
              {isRequired && (
                <span className="text-red-500 font-medium">*</span>
              )}
            </label>
          )}
          <div
            ref={containerRef}
            className={clsx(
              'relative date_picker_parent_button',
              isCalendarOpen && 'z-0'
            )}
          >
            <DatePicker
              ref={datePickerRef}
              selected={pickerSelected}
              onChange={handlePickerChange}
              minDate={pickerMinDate}
              showIcon={false}
              maxDate={pickerMaxDate}
              onMonthChange={onMonthChange}
              dateFormat={
                showTimeSelect
                  ? /h:|H:|m:|s:|aa/i.test(dateFormat)
                    ? dateFormat
                    : `${dateFormat} HH:mm`
                  : dateFormat
              }
              placeholderText={placeholderText}
              showTimeSelect={showTimeSelect}
              timeIntervals={timeIntervals}
              timeCaption={timeCaption}
              showMonthDropdown={showMonthDropdown}
              showYearDropdown={showYearDropdown}
              scrollableYearDropdown={scrollableYearDropdown}
              dropdownMode={dropdownMode}
              className={clsx(
                'datepickerInput',
                error ? 'border-red-500! focus:outline-0!' : '',
                disabled ? 'cursor-not-allowed opacity-50!' : 'cursor-pointer',
                className
              )}
              showTimeInput={showTimeInput}
              calendarClassName={clsx(
                isRangePicker && 'date-range-picker-inline',
                calendarClassName
              )}
              dayClassName={(date) => {
                const isSelected =
                  pickerSelected &&
                  date.toDateString() === pickerSelected.toDateString();

                return clsx(
                  'w-9! sm:w-10! h-9 sm:h-10 rounded-lg! inline-flex! items-center justify-center text-base',
                  isSelected &&
                    'bg-primarybtn text-white font-semibold hover:bg-primarybtn'
                );
              }}
              popperClassName={clsx(
                'date_picker_parent',
                isRangePicker && 'date_range_picker_parent'
              )}
              monthsShown={isRangePicker ? 2 : undefined}
              popperContainer={popperContainer}
              popperProps={popperProps}
              isClearable={isClearable}
              disabled={disabled}
              name={name}
              popperPlacement={
                preferOpenBelow ? 'bottom-start' : dynamicPlacement
              }
              onCalendarOpen={handleCalendarOpen}
              onCalendarClose={handleCalendarClose}
              onInputClick={handleInputClick}
              shouldCloseOnSelect={!showTimeSelect}
              showDateSelect={true}
              inline={inline}
              id={id}
              showPopperArrow={false}
              locale={enGB}
              calendarStartDay={1}
              wrapperClassName="w-full date_picker_parent_button"
              {...(selectsRange
                ? {
                    selectsRange: true as const,
                    startDate: startDate ?? undefined,
                    endDate: endDate ?? undefined
                  }
                : { selectsRange: undefined, selectsMultiple: undefined })}
              {...props}
              renderCustomHeader={({
                date,
                changeYear,
                changeMonth,
                decreaseMonth,
                increaseMonth,
                prevMonthButtonDisabled,
                nextMonthButtonDisabled
              }) => (
                <>
                  <div
                    className={clsx(
                      'flex items-center justify-between px-4',
                      headerClassName
                    )}
                  >
                    <Icon
                      onClick={decreaseMonth}
                      name="chevronDown"
                      strokeWidth="2"
                      className={`size-[20px] stroke-white rotate-90 ${prevMonthButtonDisabled && 'opacity-50 pointer-events-none'}`}
                    />
                    <span className="text-[12px] font-semibold text-white">
                      {date?.toLocaleString('default', { month: 'long' })}{' '}
                      {date?.getFullYear()}
                    </span>
                    <Icon
                      onClick={increaseMonth}
                      name="chevronDown"
                      strokeWidth="2"
                      className={`size-[20px] stroke-white -rotate-90 ${nextMonthButtonDisabled && 'opacity-50 pointer-events-none'}`}
                    />
                  </div>
                  <div
                    className={clsx('grid grid-cols-2 gap-[10px] px-4 mt-4')}
                  >
                    {/* Month Dropdown */}
                    <Select
                      options={months.map((month, index) => ({
                        label: month,
                        value: index
                      }))}
                      value={{
                        label: months[date.getMonth()],
                        value: date.getMonth()
                      }}
                      onChange={(option) =>
                        changeMonth((option as SelectOption).value)
                      }
                      isClearable={false}
                      isSearchable={false}
                      menuPlacement="bottom"
                      parentClassName="w-full"
                      StylesConfig={DATE_PICKER_HEADER_SELECT_STYLES}
                      portalRootId={true}
                    />
                    {/* Year Dropdown */}
                    <Select
                      options={yearOptions}
                      value={{
                        label: date.getFullYear().toString(),
                        value: date.getFullYear()
                      }}
                      onChange={(option) =>
                        changeYear((option as SelectOption).value)
                      }
                      isClearable={false}
                      isSearchable={false}
                      menuPlacement="bottom"
                      parentClassName="w-full"
                      StylesConfig={DATE_PICKER_HEADER_SELECT_STYLES}
                      portalRootId={true}
                      components={{ MenuList: DatePickerYearMenuList }}
                    />
                  </div>
                </>
              )}
            />
            {showIcon && (
              <div
                role="button"
                tabIndex={-1}
                onMouseDown={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                }}
                onClick={handleIconClick}
                className={clsx(
                  'datepickerIcon',
                  disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                )}
              >
                <Icon
                  name={icons}
                  className={clsx('icon-wrapper', iconClassName)}
                />
              </div>
            )}
          </div>
          {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
        </div>
      </>
    );
  }
);

export default CustomDatePicker;
