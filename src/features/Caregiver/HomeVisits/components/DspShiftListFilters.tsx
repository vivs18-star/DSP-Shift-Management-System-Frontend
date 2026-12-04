import { useCallback, useMemo } from 'react';

import { dspShiftFilterTokens } from '@features/Caregiver/HomeVisits/utils/dspShiftFilterTokens';
import {
  EMPTY_SHIFT_LIST_FILTERS,
  formatDateParam,
  hasDateOrStatusShiftListFilters,
  SHIFT_STATUS_FILTER_OPTIONS,
  type ShiftDatePreset,
  type ShiftListFilterState,
  type ShiftStatusFilterValue,
  type ShiftTimeScope
} from '@features/Caregiver/HomeVisits/utils/shiftListFilters';
import { shiftListStatusFilterTabClass } from '@features/Caregiver/HomeVisits/utils/shiftListRowUtils';
import CustomDateRangePicker, {
  type DateRangeShortcut
} from '@lib/Common/CustomDateRangePicker';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

const formatCustomRangeLabel = (
  startDate: string | null,
  endDate: string | null,
  t: (key: string, options?: Record<string, string>) => string
): string => {
  const format = (value: string) =>
    new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });

  if (startDate && endDate) {
    return t('shifts.filters.customRange', {
      start: format(startDate),
      end: format(endDate)
    });
  }
  if (startDate) {
    return t('shifts.filters.customRangeFrom', { date: format(startDate) });
  }
  if (endDate) {
    return t('shifts.filters.customRangeUntil', { date: format(endDate) });
  }
  return t('shifts.filters.presets.customRange');
};

type ActiveFilterChip = {
  id: string;
  label: string;
  onRemove: () => void;
};

type DspShiftListFiltersProps = {
  filters: ShiftListFilterState;
  onChange: (filters: ShiftListFilterState) => void;
};

const DspShiftListFilters = ({
  filters,
  onChange
}: DspShiftListFiltersProps) => {
  const { t } = useTranslation('dsp');
  const datePresetOptions = useMemo(
    () => [
      { label: t('shifts.filters.presets.allDates'), value: '' },
      { label: t('shifts.filters.presets.today'), value: 'today' },
      { label: t('shifts.filters.presets.thisWeek'), value: 'this-week' },
      { label: t('shifts.filters.presets.lastWeek'), value: 'last-week' },
      { label: t('shifts.filters.presets.thisMonth'), value: 'this-month' },
      { label: t('shifts.filters.presets.lastMonth'), value: 'last-month' },
      { label: t('shifts.filters.presets.thisYear'), value: 'this-year' },
      { label: t('shifts.filters.presets.customRange'), value: 'custom' }
    ],
    [t]
  );
  const statusFilterOptions = useMemo(
    () =>
      SHIFT_STATUS_FILTER_OPTIONS.map((option) => ({
        value: option.value,
        label: t(
          `shifts.filters.statuses.${option.value === 'PENDING_CLOCKIN' ? 'pendingClockin' : option.value.toLowerCase()}`
        )
      })),
    [t]
  );
  const updateFilters = (next: ShiftListFilterState) => {
    onChange(next);
  };

  const dateDisplayValue = useMemo(() => {
    if (filters.datePreset && filters.datePreset !== 'custom') {
      return (
        datePresetOptions.find((option) => option.value === filters.datePreset)
          ?.label ?? null
      );
    }

    if (filters.startDate || filters.endDate) {
      return formatCustomRangeLabel(filters.startDate, filters.endDate, t);
    }

    return null;
  }, [
    datePresetOptions,
    filters.datePreset,
    filters.endDate,
    filters.startDate,
    t
  ]);

  const applyPreset = useCallback(
    (preset: ShiftDatePreset) => {
      updateFilters({
        ...filters,
        datePreset: preset,
        startDate: null,
        endDate: null
      });
    },
    [filters]
  );

  const dateShortcuts = useMemo((): DateRangeShortcut[] => {
    const presetShortcuts: Array<{ label: string; preset: ShiftDatePreset }> = [
      { label: t('shifts.filters.presets.today'), preset: 'today' },
      { label: t('shifts.filters.presets.lastWeek'), preset: 'last-week' },
      { label: t('shifts.filters.presets.thisMonth'), preset: 'this-month' },
      { label: t('shifts.filters.presets.lastMonth'), preset: 'last-month' },
      { label: t('shifts.filters.presets.thisYear'), preset: 'this-year' },
      { label: t('shifts.filters.presets.thisWeek'), preset: 'this-week' }
    ];

    return presetShortcuts.map(({ label, preset }) => ({
      label,
      onSelect: () => applyPreset(preset)
    }));
  }, [applyPreset, t]);

  const handleRangeApply = useCallback(
    ({
      startDate,
      endDate
    }: {
      startDate: Date | null;
      endDate: Date | null;
    }) => {
      if (!startDate || !endDate) return;

      updateFilters({
        ...filters,
        datePreset: 'custom',
        startDate: formatDateParam(startDate),
        endDate: formatDateParam(endDate)
      });
    },
    [filters]
  );

  const handleRangeClear = useCallback(() => {
    updateFilters({
      ...filters,
      datePreset: null,
      startDate: null,
      endDate: null
    });
  }, [filters]);

  const handleStatusTabClick = (status: ShiftStatusFilterValue) => {
    const isSelected = filters.statuses.includes(status);
    updateFilters({
      ...filters,
      statuses: isSelected ? [] : [status]
    });
  };

  const clearAll = () => {
    updateFilters(EMPTY_SHIFT_LIST_FILTERS);
  };

  const timeScopeOptions: Array<{
    value: ShiftTimeScope;
    label: string;
  }> = [
    { value: 'all', label: t('shifts.filters.timeScopes.all') },
    { value: 'past', label: t('shifts.filters.timeScopes.past') },
    { value: 'future', label: t('shifts.filters.timeScopes.future') }
  ];

  const handleTimeScopeChange = (timeScope: ShiftTimeScope) => {
    updateFilters({
      ...filters,
      timeScope
    });
  };

  const removeDateFilter = useCallback(() => {
    onChange({
      ...filters,
      datePreset: null,
      startDate: null,
      endDate: null
    });
  }, [filters, onChange]);

  const activeFilterChips = useMemo((): ActiveFilterChip[] => {
    const chips: ActiveFilterChip[] = [];

    if (filters.datePreset && filters.datePreset !== 'custom') {
      const label = datePresetOptions.find(
        (option) => option.value === filters.datePreset
      )?.label;
      if (label) {
        chips.push({
          id: 'date-preset',
          label,
          onRemove: removeDateFilter
        });
      }
    } else if (filters.startDate || filters.endDate) {
      chips.push({
        id: 'date-custom',
        label: formatCustomRangeLabel(filters.startDate, filters.endDate, t),
        onRemove: removeDateFilter
      });
    }

    return chips;
  }, [datePresetOptions, filters, removeDateFilter, t]);

  const showActiveFilters = hasDateOrStatusShiftListFilters(filters);

  return (
    <div className="border border-mediumDarkBorder rounded-[8px] p-[20px] bg-white dark:bg-base400 dark:border-base200">
      <div className="flex items-center justify-between mb-[16px]">
        <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-grey500">
          <Icon
            name="funnel"
            className="size-[16px] stroke-grey500"
            strokeWidth="2"
          />
          <span className="inline-block">{t('shifts.filters.title')}</span>
        </div>
        <button
          type="button"
          onClick={clearAll}
          className="cursor-pointer text-[12px] text-grey500 hover:underline"
        >
          {t('shifts.filters.clearAll')}
        </button>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-3">
          <div
            className="inline-flex h-9 items-center rounded-[6px] border border-mediumDarkBorder bg-grey100 p-[3px] dark:border-base200 dark:bg-base500"
            role="group"
            aria-label={t('shifts.filters.timeScope')}
          >
            {timeScopeOptions.map((option) => {
              const selected = (filters.timeScope ?? 'all') === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleTimeScopeChange(option.value)}
                  className={clsx(
                    'h-full rounded-[4px] px-3 text-[12px] font-semibold transition-colors',
                    selected
                      ? 'bg-dsp-cta text-on-brand'
                      : 'text-grey500 hover:bg-dsp-link/10'
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label={t('shifts.filters.status')}
          >
            {statusFilterOptions.map((option) => {
              const selected = filters.statuses.includes(option.value);
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleStatusTabClick(option.value)}
                  className={shiftListStatusFilterTabClass(
                    option.value,
                    selected
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="w-full shrink-0 lg:ml-auto lg:w-auto lg:min-w-[12rem] lg:max-w-[14rem]">
          <CustomDateRangePicker
            label={t('shifts.filters.dateRange')}
            inputVariant="dsp-filter"
            iconName="calendarDays"
            startDate={
              filters.startDate
                ? new Date(`${filters.startDate}T00:00:00`)
                : null
            }
            endDate={
              filters.endDate ? new Date(`${filters.endDate}T00:00:00`) : null
            }
            displayValue={dateDisplayValue}
            onApply={handleRangeApply}
            onClear={handleRangeClear}
            placeholderText={t('shifts.filters.allDates')}
            isClearable
            shortcuts={dateShortcuts}
            parentClassName={clsx(
              '!gap-0',
              dspShiftFilterTokens.filterSelectWrap
            )}
          />
        </div>
      </div>

      {showActiveFilters ? (
        <div className="mt-[15px] flex flex-wrap gap-[5px] border-t-[1px] border-t-mediumDarkBorder pt-[15px] dark:border-base200">
          <span className="relative top-[1px] text-[13px] font-medium text-grey500">
            {t('shifts.filters.activeFilters')}
          </span>
          {activeFilterChips.map((chip) => (
            <span
              key={chip.id}
              className="inline-flex items-center rounded-[3px] border border-mediumDarkBorder bg-grey100 px-[6px] py-[2px] text-[12px] text-grey500 dark:border-base200 dark:bg-base500"
            >
              <span className="inline-block">{chip.label}</span>
              <button
                type="button"
                onClick={chip.onRemove}
                className="relative right-[-2px] size-[14px] ml-0.75 shrink-0"
                aria-label={t('shifts.filters.removeFilter', {
                  label: chip.label
                })}
              >
                <Icon
                  name="x"
                  className="size-full shrink-0 stroke-error600 cursor-pointer stroke-1 dark:stroke-2"
                />
              </button>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
};

export default DspShiftListFilters;
