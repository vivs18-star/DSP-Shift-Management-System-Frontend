import CustomDatePicker from '@lib/Common/CustomDatePicker';
import Select from '@lib/Common/Select';

import {
  LLM_USAGE_MAX_RANGE_DAYS,
  utcRangeDayCount,
  utcTodayPickerDate
} from '../lib/dateRange';
import {
  mergeMultiSelectOptions,
  multiSelectValueOptions
} from '../lib/mergeMultiSelectOptions';

import type { LlmUsageFilterOptions, LlmUsageFilters } from '../types';

export const FEATURE_AREA_OPTIONS = [
  'Help chat',
  'Shift AI',
  'Client tools',
  'Writing assist',
  'Admin analytics',
  'Evaluation',
  'Other'
] as const;

type Option = { value: string; label: string };

const toOptions = (values: string[]): Option[] =>
  values.map((value) => ({ value, label: value }));

interface MultiSelectFieldProps {
  label: string;
  options: Option[];
  value: string[];
  onChange: (values: string[]) => void;
  placeholder: string;
  isLoading?: boolean;
  resolveMissingLabel?: (value: string) => string;
}

const MultiSelectField = ({
  label,
  options,
  value,
  onChange,
  placeholder,
  isLoading,
  resolveMissingLabel
}: MultiSelectFieldProps) => {
  const mergedOptions = mergeMultiSelectOptions(
    options,
    value,
    resolveMissingLabel
  );

  return (
    <Select
      label={label}
      isMulti
      isClearable
      options={mergedOptions}
      value={multiSelectValueOptions(mergedOptions, value)}
      onChange={(val: unknown) => {
        if (Array.isArray(val)) {
          onChange((val as Option[]).map((option) => String(option.value)));
        } else {
          onChange([]);
        }
      }}
      placeholder={placeholder}
      isLoading={isLoading}
    />
  );
};

const UTC_YMD = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Calendar date for the picker (API stores the same Y-M-D as UTC range bounds). */
const utcYmdToPickerDate = (ymd: string): Date | null => {
  const match = UTC_YMD.exec(ymd);
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
};

const pickerDateToUtcYmd = (date: Date | string | null): string => {
  if (!date) return '';
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export interface LlmUsageFilterBarProps {
  filters: LlmUsageFilters;
  onFiltersChange: (filters: LlmUsageFilters) => void;
  options: LlmUsageFilterOptions | undefined;
  isOptionsLoading?: boolean;
  onRefresh: () => void;
}

export const LlmUsageFilterBar = ({
  filters,
  onFiltersChange,
  options,
  isOptionsLoading,
  onRefresh
}: LlmUsageFilterBarProps) => {
  const update = (patch: Partial<LlmUsageFilters>) =>
    onFiltersChange({ ...filters, ...patch });

  const rangeDays = utcRangeDayCount(filters.startDate, filters.endDate);
  const rangeTooWide = rangeDays > LLM_USAGE_MAX_RANGE_DAYS;
  const utcToday = utcTodayPickerDate();
  const endAsPicker = utcYmdToPickerDate(filters.endDate);
  const startPickerMax =
    endAsPicker && endAsPicker.getTime() <= utcToday.getTime()
      ? endAsPicker
      : utcToday;

  return (
    <section className="rounded-xl border border-aa-card-border bg-aa-card px-4 py-4 shadow-[var(--aa-card-shadow)]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          Filters
        </p>
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          Refresh data
        </button>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <div className="flex flex-col gap-2 sm:col-span-2 xl:col-span-2">
          <label className="block text-sm font-medium leading-5 text-muted-foreground">
            Date range (UTC)
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5">
            <CustomDatePicker
              selected={utcYmdToPickerDate(filters.startDate)}
              onChange={(date: Date | string) => {
                const next = pickerDateToUtcYmd(date as Date | null);
                if (next) update({ startDate: next });
              }}
              placeholderText="MM/DD/YYYY"
              maxDate={startPickerMax}
              portalRootId="body"
              preferOpenBelow
            />
            <CustomDatePicker
              selected={utcYmdToPickerDate(filters.endDate)}
              onChange={(date: Date | string) => {
                const next = pickerDateToUtcYmd(date as Date | null);
                if (next) update({ endDate: next });
              }}
              placeholderText="MM/DD/YYYY"
              minDate={utcYmdToPickerDate(filters.startDate) || undefined}
              maxDate={utcToday}
              portalRootId="body"
              preferOpenBelow
            />
          </div>
          <p
            className={
              rangeTooWide
                ? 'text-xs font-medium text-red-600 dark:text-red-400'
                : 'text-xs text-muted-foreground'
            }
          >
            {rangeTooWide
              ? `This range is ${rangeDays} days. Maximum ${LLM_USAGE_MAX_RANGE_DAYS} days per request — narrow the dates (for example last 7 days).`
              : `Up to ${LLM_USAGE_MAX_RANGE_DAYS} days per request (UTC). End date cannot be in the future.`}
          </p>
        </div>
        <MultiSelectField
          label="Feature area"
          options={toOptions([...FEATURE_AREA_OPTIONS])}
          value={filters.featureArea}
          onChange={(featureArea) => update({ featureArea })}
          placeholder="All feature areas"
        />
        <MultiSelectField
          label="Feature"
          options={toOptions(options?.features ?? [])}
          value={filters.feature}
          onChange={(feature) => update({ feature })}
          placeholder="All features"
          isLoading={isOptionsLoading}
        />
        <MultiSelectField
          label="Model"
          options={toOptions(options?.models ?? [])}
          value={filters.model}
          onChange={(model) => update({ model })}
          placeholder="All models"
          isLoading={isOptionsLoading}
        />
        <MultiSelectField
          label="Status"
          options={toOptions(options?.statuses ?? [])}
          value={filters.status}
          onChange={(status) => update({ status })}
          placeholder="All statuses"
          isLoading={isOptionsLoading}
        />
        <MultiSelectField
          label="User"
          options={(options?.users ?? []).map((user) => ({
            value: user.id,
            label: user.label
          }))}
          value={filters.userId}
          onChange={(userId) => update({ userId })}
          placeholder="All users"
          isLoading={isOptionsLoading}
          resolveMissingLabel={(id) => id}
        />
      </div>
    </section>
  );
};

export default LlmUsageFilterBar;
