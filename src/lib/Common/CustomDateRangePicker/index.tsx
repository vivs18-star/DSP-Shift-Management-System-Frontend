import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react';

import clsx from 'clsx';
import moment from 'moment';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import { getMomentLocale } from '@/helper/dateUtils';

import Icon, { type IconNameType } from '../Icon';

export type DateRangePickerValue = {
  startDate: Date | null;
  endDate: Date | null;
};

export type DateRangeShortcut = {
  label: string;
  onSelect: () => void;
};

export interface CustomDateRangePickerProps {
  startDate?: Date | string | null;
  endDate?: Date | string | null;
  onApply: (value: DateRangePickerValue) => void;
  onClear?: () => void;
  minDate?: Date;
  maxDate?: Date;
  filterDate?: (date: Date) => boolean;
  placeholderText?: string;
  isClearable?: boolean;
  disabled?: boolean;
  label?: string;
  labelClassName?: string;
  parentClassName?: string;
  className?: string;
  iconClassName?: string;
  showIcon?: boolean;
  showShortcuts?: boolean;
  shortcuts?: DateRangeShortcut[];
  displayValue?: string | null;
  error?: string;
  iconName?: IconNameType;
  inputVariant?: 'default' | 'dsp-filter';
}

const PANEL_WIDTH_DESKTOP = 532;
const PANEL_WIDTH_MOBILE = 280;

const parseDateValue = (value?: Date | string | null): Date | null => {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const formatRangeLabel = (start: Date | null, end: Date | null): string => {
  const format = (date: Date) =>
    moment(date).locale(getMomentLocale()).format('DD MMM YYYY');
  if (start && end) return `${format(start)} ~ ${format(end)}`;
  if (start) return `${format(start)} ~`;
  if (end) return `~ ${format(end)}`;
  return '';
};

type ShortcutLabelKey =
  | 'today'
  | 'yesterday'
  | 'thisWeek'
  | 'lastWeek'
  | 'last7Days'
  | 'thisMonth'
  | 'last30Days'
  | 'lastMonth'
  | 'thisYear';

const buildDefaultShortcuts = (
  t: (key: string) => string
): ResolvedShortcut[] => {
  const today = moment().startOf('day');
  const definitions: Array<[ShortcutLabelKey, moment.Moment, moment.Moment]> = [
    ['today', today.clone(), today.clone()],
    [
      'yesterday',
      today.clone().subtract(1, 'day'),
      today.clone().subtract(1, 'day')
    ],
    ['thisWeek', moment().startOf('isoWeek'), moment().endOf('isoWeek')],
    [
      'lastWeek',
      moment().subtract(1, 'week').startOf('isoWeek'),
      moment().subtract(1, 'week').endOf('isoWeek')
    ],
    ['last7Days', today.clone().subtract(6, 'days'), today.clone()],
    ['thisMonth', moment().startOf('month'), moment().endOf('month')],
    ['last30Days', today.clone().subtract(29, 'days'), today.clone()],
    [
      'lastMonth',
      moment().subtract(1, 'month').startOf('month'),
      moment().subtract(1, 'month').endOf('month')
    ],
    ['thisYear', moment().startOf('year'), moment().endOf('year')]
  ];

  return definitions.map(([labelKey, start, end]) => ({
    label: t(`dateRangeShortcuts.${labelKey}`),
    onSelect: () => undefined,
    resolveRange: () => ({
      startDate: start.toDate(),
      endDate: end.toDate()
    })
  }));
};

type ResolvedShortcut = DateRangeShortcut & {
  resolveRange?: () => DateRangePickerValue;
};

type CalendarCell = {
  key: string;
  date: Date | null;
};

const WEEKDAY_LABELS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

const startOfDay = (date: Date) => moment(date).startOf('day').toDate();

const isSameDay = (left: Date | null, right: Date | null) =>
  Boolean(left && right && moment(left).isSame(right, 'day'));

const isBeforeDay = (left: Date, right: Date) =>
  moment(left).startOf('day').isBefore(moment(right).startOf('day'));

const isAfterDay = (left: Date, right: Date) =>
  moment(left).startOf('day').isAfter(moment(right).startOf('day'));

const isBetweenInclusive = (
  date: Date,
  start: Date | null,
  end: Date | null
) => {
  if (!start || !end) return false;
  const current = moment(date).startOf('day');
  return current.isBetween(
    moment(start).startOf('day'),
    moment(end).startOf('day'),
    'day',
    '[]'
  );
};

const addMonths = (date: Date, amount: number) =>
  moment(date).add(amount, 'month').toDate();

const monthLabel = (date: Date) =>
  moment(date).locale(getMomentLocale()).format('MMMM YYYY');

const buildMonthCells = (monthDate: Date): CalendarCell[] => {
  const start = moment(monthDate).startOf('month');
  const daysInMonth = start.daysInMonth();
  const leadingBlanks = (start.day() + 6) % 7;
  const cells: CalendarCell[] = [];

  for (let index = 0; index < leadingBlanks; index += 1) {
    cells.push({ key: `blank-start-${index}`, date: null });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = start.clone().date(day).toDate();
    cells.push({ key: moment(date).format('YYYY-MM-DD'), date });
  }

  const trailingBlanks = (7 - (cells.length % 7)) % 7;
  for (let index = 0; index < trailingBlanks; index += 1) {
    cells.push({ key: `blank-end-${index}`, date: null });
  }

  return cells;
};

const useIsMobileCalendar = () => {
  const [isMobile, setIsMobile] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(max-width: 639px)').matches
  );

  useEffect(() => {
    const media = window.matchMedia('(max-width: 639px)');
    const onChange = (event: MediaQueryListEvent) => setIsMobile(event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return isMobile;
};

export const CustomDateRangePicker = ({
  startDate,
  endDate,
  onApply,
  onClear,
  minDate,
  maxDate,
  filterDate,
  placeholderText,
  isClearable = false,
  disabled = false,
  label,
  labelClassName,
  parentClassName,
  className,
  iconClassName,
  showIcon = true,
  showShortcuts = true,
  shortcuts,
  displayValue,
  error,
  iconName = 'calendar',
  inputVariant = 'default'
}: CustomDateRangePickerProps) => {
  const { t } = useTranslation('common');
  const resolvedPlaceholder =
    placeholderText ?? t('dateRangeShortcuts.selectRange');
  const committedStart = useMemo(() => parseDateValue(startDate), [startDate]);
  const committedEnd = useMemo(() => parseDateValue(endDate), [endDate]);
  const isMobileCalendar = useIsMobileCalendar();

  const [draftStart, setDraftStart] = useState<Date | null>(committedStart);
  const [draftEnd, setDraftEnd] = useState<Date | null>(committedEnd);
  const [hoverDate, setHoverDate] = useState<Date | null>(null);
  const [visibleMonth, setVisibleMonth] = useState<Date>(
    committedStart ?? new Date()
  );
  const [isOpen, setIsOpen] = useState(false);
  const [panelStyle, setPanelStyle] = useState<React.CSSProperties>(() => ({
    position: 'fixed',
    width: PANEL_WIDTH_DESKTOP,
    zIndex: 10100,
    visibility: 'hidden'
  }));

  const anchorRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const computePanelStyle = useCallback((): React.CSSProperties => {
    const width = isMobileCalendar ? PANEL_WIDTH_MOBILE : PANEL_WIDTH_DESKTOP;
    const anchor = anchorRef.current;
    if (!anchor) {
      return {
        position: 'fixed',
        width,
        zIndex: 10100,
        visibility: 'hidden'
      };
    }

    const rect = anchor.getBoundingClientRect();
    const left = Math.min(
      Math.max(16, rect.left),
      window.innerWidth - width - 16
    );
    const top = rect.bottom + 8;
    const fitsBelow = top + 420 < window.innerHeight;
    const resolvedTop = fitsBelow ? top : Math.max(16, rect.top - 8 - 400);

    return {
      position: 'fixed',
      top: resolvedTop,
      left,
      width,
      zIndex: 10100,
      visibility: 'visible'
    };
  }, [isMobileCalendar]);

  const resolvedShortcuts = useMemo((): ResolvedShortcut[] => {
    if (!showShortcuts) return [];
    if (shortcuts?.length) {
      return shortcuts.map((shortcut) => ({ ...shortcut }));
    }
    return buildDefaultShortcuts(t);
  }, [shortcuts, showShortcuts, t]);

  const monthsShown = isMobileCalendar ? 1 : 2;

  const inputDisplayValue =
    displayValue ?? formatRangeLabel(committedStart, committedEnd) ?? '';

  const hasClearValue = Boolean(committedStart || committedEnd || displayValue);

  const closePanel = () => {
    setIsOpen(false);
    setDraftStart(committedStart);
    setDraftEnd(committedEnd);
    setHoverDate(null);
    setPanelStyle((current) => ({ ...current, visibility: 'hidden' }));
  };

  const openPanel = () => {
    if (disabled) return;
    setDraftStart(committedStart);
    setDraftEnd(committedEnd);
    setHoverDate(null);
    setVisibleMonth(committedStart ?? new Date());
    const width = isMobileCalendar ? PANEL_WIDTH_MOBILE : PANEL_WIDTH_DESKTOP;
    setPanelStyle({
      position: 'fixed',
      width,
      zIndex: 10100,
      visibility: 'hidden'
    });
    setIsOpen(true);
  };

  useLayoutEffect(() => {
    if (!isOpen) return;
    setPanelStyle(computePanelStyle());

    const onLayoutChange = () => setPanelStyle(computePanelStyle());
    window.addEventListener('resize', onLayoutChange);
    window.addEventListener('scroll', onLayoutChange, true);

    return () => {
      window.removeEventListener('resize', onLayoutChange);
      window.removeEventListener('scroll', onLayoutChange, true);
    };
  }, [isOpen, computePanelStyle]);

  useEffect(() => {
    if (!isOpen) return;

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (anchorRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      if ((target as Element).closest?.('.react-select__menu-portal')) return;
      closePanel();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closePanel();
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, committedEnd, committedStart]);

  const isDateDisabled = (date: Date) => {
    const current = startOfDay(date);
    if (minDate && isBeforeDay(current, startOfDay(minDate))) return true;
    if (maxDate && isAfterDay(current, startOfDay(maxDate))) return true;
    if (filterDate && !filterDate(current)) return true;
    return false;
  };

  const handleDateClick = (date: Date) => {
    if (isDateDisabled(date)) return;
    const selected = startOfDay(date);

    if (!draftStart || draftEnd) {
      setDraftStart(selected);
      setDraftEnd(null);
      setHoverDate(null);
      return;
    }

    if (isBeforeDay(selected, draftStart)) {
      setDraftStart(selected);
      setDraftEnd(null);
      setHoverDate(null);
      return;
    }

    setDraftEnd(selected);
    setHoverDate(null);
  };

  const handleApply = () => {
    onApply({ startDate: draftStart, endDate: draftEnd });
    setIsOpen(false);
  };

  const handleShortcutClick = (shortcut: ResolvedShortcut) => {
    if (shortcut.resolveRange) {
      const range = shortcut.resolveRange();
      onApply(range);
      setIsOpen(false);
      return;
    }

    shortcut.onSelect();
    setIsOpen(false);
  };

  const handleClear = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    onClear?.();
  };

  const canApply = Boolean(draftStart && draftEnd);
  const previewEnd = !draftEnd && draftStart && hoverDate ? hoverDate : null;
  const visibleMonths = useMemo(
    () =>
      Array.from({ length: monthsShown }, (_, index) =>
        addMonths(visibleMonth, index)
      ),
    [monthsShown, visibleMonth]
  );

  const renderDay = (date: Date) => {
    const disabledDay = isDateDisabled(date);
    const isStart = isSameDay(date, draftStart);
    const isEnd = isSameDay(date, draftEnd);
    const isToday = moment(date).isSame(moment(), 'day');
    const isCommittedMiddle =
      isBetweenInclusive(date, draftStart, draftEnd) && !isStart && !isEnd;
    const isPreviewMiddle =
      previewEnd &&
      draftStart &&
      isBetweenInclusive(date, draftStart, previewEnd) &&
      !isStart &&
      !isSameDay(date, previewEnd);
    const isPreviewEnd = previewEnd && isSameDay(date, previewEnd);
    const isRangeMiddle = isCommittedMiddle || isPreviewMiddle;

    return (
      <button
        key={moment(date).format('YYYY-MM-DD')}
        type="button"
        disabled={disabledDay}
        onClick={() => handleDateClick(date)}
        onMouseEnter={() => {
          if (draftStart && !draftEnd && !disabledDay) {
            setHoverDate(startOfDay(date));
          }
        }}
        className={clsx(
          'cursor-pointer relative flex h-8 w-8 items-center justify-center rounded-md text-sm transition-colors',
          disabledDay
            ? 'cursor-not-allowed text-grey300 dark:text-muted-foreground'
            : isRangeMiddle
              ? 'rounded-none bg-primary/12 text-foreground hover:bg-primary/16 dark:bg-primary/20 dark:text-foreground dark:hover:bg-primary/24'
              : 'text-grey500 hover:bg-grey100 dark:hover:bg-base500',
          (isStart || isEnd || isPreviewEnd) &&
            'bg-primarybtn font-semibold text-white hover:bg-primarybtn',
          isStart && !isEnd && 'rounded-l-md rounded-r-none',
          (isEnd || isPreviewEnd) && !isStart && 'rounded-l-none rounded-r-md',
          isStart && (isEnd || isPreviewEnd) && 'rounded-md',
          isToday &&
            !isStart &&
            !isEnd &&
            !isPreviewEnd &&
            !isRangeMiddle &&
            'bg-primary font-semibold text-[#ffffff]! hover:bg-primary',
          isToday &&
            isRangeMiddle &&
            'bg-primary/18 font-semibold text-primary ring-2 ring-inset ring-primarybtn hover:bg-primary/22 dark:text-primary'
        )}
      >
        {date.getDate()}
      </button>
    );
  };

  const renderMonth = (monthDate: Date, index: number) => (
    <div
      key={moment(monthDate).format('YYYY-MM')}
      className={clsx(
        'flex-1 bg-card datepickerBox',
        index > 0 && 'border-l border-border'
      )}
    >
      <div className="dateHeaderDark flex items-center justify-between rounded-t-md bg-primarybtn px-2 py-2 dark:bg-primary!">
        {index === 0 ? (
          <button
            type="button"
            aria-label={t('accessibility.previousMonth')}
            onClick={() => setVisibleMonth((current) => addMonths(current, -1))}
            className="cursor-pointer"
          >
            <Icon
              strokeWidth="2"
              name="chevronDown"
              className="icon-wrapper size-[20px] stroke-[#ffffff] rotate-90"
            />
          </button>
        ) : (
          <span className="h-5 w-5" />
        )}
        <span className="inline-block text-xs font-semibold text-white">
          {monthLabel(monthDate)}
        </span>
        {index === visibleMonths.length - 1 ? (
          <button
            type="button"
            aria-label={t('accessibility.nextMonth')}
            onClick={() => setVisibleMonth((current) => addMonths(current, 1))}
            className="cursor-pointer"
          >
            <Icon
              name="chevronDown"
              strokeWidth="2"
              className="icon-wrapper size-[20px] stroke-[#ffffff] -rotate-90"
            />
          </button>
        ) : (
          <span className="h-5 w-5" />
        )}
      </div>
      <div className="px-3 py-3">
        <div className="grid grid-cols-7 gap-y-1">
          {WEEKDAY_LABELS.map((label) => (
            <div
              key={label}
              className="flex h-7 items-center justify-center text-xs font-semibold text-grey500"
            >
              {label}
            </div>
          ))}
          {buildMonthCells(monthDate).map((cell) =>
            cell.date ? (
              renderDay(cell.date)
            ) : (
              <span key={cell.key} className="h-8 w-8" />
            )
          )}
        </div>
      </div>
    </div>
  );

  const calendarPanel =
    isOpen &&
    panelStyle.visibility === 'visible' &&
    typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={panelRef}
            style={panelStyle}
            className="date-range-picker-popover date_range_picker_parent"
            role="dialog"
            aria-label={t('accessibility.dateRangePicker')}
          >
            <div className="date-range-picker-shell">
              <div className="flex">{visibleMonths.map(renderMonth)}</div>

              <div className="date-range-picker-footer">
                {showShortcuts && resolvedShortcuts.length > 0 ? (
                  <div className="grid grid-cols-3 gap-[8px] px-4">
                    {resolvedShortcuts.map((shortcut) => (
                      <button
                        key={shortcut.label}
                        type="button"
                        className="text-left text-xs text-primary hover:underline sm:text-sm cursor-pointer dark:text-[#ffffff]"
                        onClick={() => handleShortcutClick(shortcut)}
                      >
                        {shortcut.label}
                      </button>
                    ))}
                  </div>
                ) : null}
                <div
                  className={clsx(
                    'flex justify-end',
                    showShortcuts
                      ? 'mt-3 border-t-[1px] border-t-mediumDarkBorder pt-3 px-4 dark:border-t-base200'
                      : ''
                  )}
                >
                  <button
                    type="button"
                    onClick={handleApply}
                    className={`text-sm min-w-[100px] border border-mediumDarkBorder rounded-[6px] py-2 px-5 bg-primary text-[#ffffff] ${!canApply && 'opacity-60 pointer-events-none'} dark:bg-success700 dark:border-success700`}
                  >
                    {t('dateRangeShortcuts.ok')}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div className={clsx('w-full', parentClassName)}>
      {label ? (
        <label
          className={clsx(
            inputVariant === 'dsp-filter'
              ? 'mb-[5px] block text-[12px] font-semibold text-grey500'
              : 'mb-2 flex items-center gap-1 text-sm font-medium leading-5 text-muted-foreground',
            labelClassName
          )}
        >
          {label}
        </label>
      ) : null}

      <div
        ref={anchorRef}
        className={clsx(
          'relative',
          inputVariant === 'dsp-filter'
            ? 'date_picker_parent_button'
            : 'date_picker_parent_button'
        )}
      >
        <input
          type="text"
          readOnly
          disabled={disabled}
          value={inputDisplayValue}
          placeholder={resolvedPlaceholder}
          onClick={openPanel}
          onMouseDown={(event) => event.preventDefault()}
          className={clsx(
            inputVariant === 'dsp-filter'
              ? 'datepickerInput w-full cursor-pointer'
              : 'min-h-50px w-full rounded-14px border border-border bg-input-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-1 focus:outline-primary sm:text-base',
            error ? 'border-red-500! focus:outline-0!' : '',
            disabled ? 'cursor-not-allowed opacity-50!' : 'cursor-pointer',
            isClearable && hasClearValue ? 'pr-10' : showIcon ? 'pr-10' : '',
            className
          )}
        />

        {isClearable && hasClearValue && !disabled ? (
          <button
            type="button"
            aria-label={t('accessibility.clearDateRange')}
            onClick={handleClear}
            className="absolute top-2/4 right-9 z-10 flex h-5 w-5 -translate-y-2/4 items-center justify-center text-muted-foreground hover:text-foreground"
          >
            <Icon name="close" className="h-3.5 w-3.5" />
          </button>
        ) : null}

        {showIcon ? (
          <button
            type="button"
            aria-label={t('accessibility.openDateRangePicker')}
            disabled={disabled}
            onMouseDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
            }}
            onClick={(event) => {
              event.stopPropagation();
              openPanel();
            }}
            className={clsx(
              'absolute top-2/4 right-3 z-10 -translate-y-2/4',
              disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
            )}
          >
            <Icon
              name={iconName}
              className={clsx(
                inputVariant === 'dsp-filter'
                  ? 'icon-wrapper size-[18px] stroke-grey400'
                  : 'icon-wrapper h-5 w-5 text-muted-foreground',
                iconClassName
              )}
            />
          </button>
        ) : null}
      </div>

      {calendarPanel}
      {error ? <p className="mt-1 text-xs text-red-500">{error}</p> : null}
    </div>
  );
};

export default CustomDateRangePicker;
