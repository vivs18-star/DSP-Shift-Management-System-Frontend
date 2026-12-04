import { useEffect, useMemo, useState } from 'react';

import { useGetSystemConfigByCategory } from '@api/systemConfig';
import { SystemConfigItem } from '@api/types/systemConfig.dto';
import {
  DEFAULT_COMMENT_HELP_TEXT,
  DEFAULT_TIME_HELP_TEXT,
  buildCategorySettingsMap,
  type CarePlanCategorySettings
} from '@constant/carePlanCategorySettings';
import { SYSTEM_CONFIG_CATEGORY } from '@constant/index';
import {
  CARE_PLAN_DAYS_OF_WEEK,
  CARE_PLAN_FREQUENCY_KINDS,
  CARE_PLAN_INTERVAL_DAYS_MAX,
  CARE_PLAN_INTERVAL_DAYS_MIN,
  parseTimingNumber,
  timingParamsForKind,
  validateCarePlanTiming
} from '@helper/carePlanTiming';
import Select, { type DefaultStylesConfig } from '@lib/Common/Select';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import type { CarePlanDocumentLink } from '@api/types/carePlanDocumentLink.dto';
import type { CarePlanFrequencyKind } from '@api/types/shiftCarePlan.dto';

type FrequencyOption = { label: string; value: CarePlanFrequencyKind };
type DayOfWeekOption = { label: string; value: string };
type CategoryOption = { label: string; value: string; color: string };

const compactSelectStyles: DefaultStylesConfig<FrequencyOption> = {
  control: () => ({
    minHeight: '32px',
    height: '32px',
    borderRadius: '8px',
    '& > div': {
      minHeight: '32px'
    }
  }),
  valueContainer: () => ({
    padding: '0 8px'
  }),
  singleValue: () => ({
    fontSize: '12px'
  }),
  placeholder: () => ({
    fontSize: '12px'
  }),
  option: () => ({
    fontSize: '12px',
    padding: '8px 10px'
  }),
  indicatorsContainer: () => ({
    paddingRight: '6px'
  })
};

const FALLBACK_CATEGORIES: CategoryOption[] = [
  { label: 'Checklist', value: 'CHECKLIST', color: '#DCFCE7' },
  {
    label: 'Support Needs (ADL/IADL)',
    value: 'SUPPORT_NEEDS_ADL_IADL',
    color: '#FFD6F5'
  },
  { label: 'Identified Risks', value: 'IDENTIFIED_RISKS', color: '#FECACA' },
  {
    label: 'Desired Outcomes/Goals',
    value: 'DESIRED_OUTCOMES_GOALS',
    color: '#BFDBFE'
  }
];

const categorySelectStyles: DefaultStylesConfig<CategoryOption> =
  compactSelectStyles as unknown as DefaultStylesConfig<CategoryOption>;

const dayOfWeekSelectStyles: DefaultStylesConfig<DayOfWeekOption> =
  compactSelectStyles as unknown as DefaultStylesConfig<DayOfWeekOption>;

export type CarePlanItemFormRow = {
  id: string;
  label: string;
  actionable: boolean;
  frequencyKind?: CarePlanFrequencyKind;
  /** Yup form values may be `null` when cleared. */
  intervalHours?: number | null;
  timesPerDay?: number | null;
  /** EVERY_X_DAYS: whole days between completions (1–365, required). */
  intervalDays?: number | null;
  /** WEEKLY: 0 = Sunday … 6 = Saturday; empty = any day of the week. */
  dayOfWeek?: number | null;
  commentRequired?: boolean;
  timeRequired?: boolean;
  commentHelpText?: string | null;
  timeHelpText?: string | null;
  /** Stable category key from System Settings (e.g. GOALS, CHECKLIST). */
  category?: string;
  /** Shade snapshotted from System Settings at save time. */
  categoryColor?: string | null;
  /** @deprecated legacy string frequency */
  frequency?: string;
  documentLink?: CarePlanDocumentLink | null;
};

type Props = {
  row: CarePlanItemFormRow;
  onChange: (row: CarePlanItemFormRow) => void;
  portalRootId?: string | true;
  /** When true, category is fixed and the category selector is hidden. */
  hideCategory?: boolean;
  /** When true, category is shown but cannot be changed (existing plan items). */
  disableCategoryChange?: boolean;
  /** Applied when hideCategory is true (e.g. OTHER). */
  fixedCategory?: string;
  fixedCategoryColor?: string | null;
};

const numberInputClassName = clsx(
  'w-full rounded-8px border border-border bg-input-background px-2.5 py-1.5 text-xs text-foreground',
  'placeholder:text-muted-foreground focus:outline-1 focus:outline-primary'
);

const toDraft = (value: number | null | undefined) =>
  value != null ? String(value) : '';

const parseDraft = parseTimingNumber;

function toCategoryOptions(
  items: SystemConfigItem[] | undefined
): CategoryOption[] {
  if (!items?.length) return FALLBACK_CATEGORIES;
  return items
    .map((item) => ({
      label: item.label,
      value:
        String(item.metadata?.key || item.label)
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9]+/g, '_')
          .replace(/^_+|_+$/g, '') || 'CHECKLIST',
      color: String(item.metadata?.color || '#E5E7EB')
    }))
    .filter((opt) => opt.value !== 'OTHER');
}

/** Defaults from System Settings Completed status for a category. */
export function getCategoryCompletionDefaults(
  settings: CarePlanCategorySettings | undefined
): {
  commentRequired: boolean;
  timeRequired: boolean;
  commentHelpText: string;
  timeHelpText: string;
} {
  const completed = settings?.statusOptions?.find(
    (opt) => opt.key === 'COMPLETED'
  );
  return {
    commentRequired: Boolean(completed?.requireComment),
    timeRequired: Boolean(completed?.requireTime),
    commentHelpText:
      completed?.commentHelpText?.trim() || DEFAULT_COMMENT_HELP_TEXT,
    timeHelpText: completed?.timeHelpText?.trim() || DEFAULT_TIME_HELP_TEXT
  };
}

export function CarePlanFrequencyEditor({
  row,
  onChange,
  portalRootId = true,
  hideCategory = false,
  disableCategoryChange = false,
  fixedCategory = 'CHECKLIST',
  fixedCategoryColor = null
}: Props) {
  const effectiveRow: CarePlanItemFormRow = hideCategory
    ? {
        ...row,
        category: fixedCategory,
        categoryColor: fixedCategoryColor ?? row.categoryColor
      }
    : row;

  const emitChange = (next: CarePlanItemFormRow) => {
    if (!hideCategory) {
      onChange(next);
      return;
    }
    onChange({
      ...next,
      category: fixedCategory,
      categoryColor: fixedCategoryColor ?? next.categoryColor
    });
  };

  const kind = effectiveRow.frequencyKind ?? 'ONCE_PER_SHIFT';
  const { t } = useTranslation('clients');
  const [intervalHoursDraft, setIntervalHoursDraft] = useState(() =>
    toDraft(effectiveRow.intervalHours)
  );
  const [timesPerDayDraft, setTimesPerDayDraft] = useState(() =>
    toDraft(effectiveRow.timesPerDay)
  );
  const [intervalDaysDraft, setIntervalDaysDraft] = useState(() =>
    toDraft(effectiveRow.intervalDays)
  );

  const { data: categoryConfigs } = useGetSystemConfigByCategory(
    SYSTEM_CONFIG_CATEGORY.CARE_PLAN_CATEGORY
  );

  const categoryOptions = useMemo(
    () => toCategoryOptions(categoryConfigs as SystemConfigItem[] | undefined),
    [categoryConfigs]
  );

  const categorySettingsByKey = useMemo(
    () =>
      buildCategorySettingsMap(
        (categoryConfigs as SystemConfigItem[] | undefined) ?? []
      ),
    [categoryConfigs]
  );

  const selectedCategoryKey = (
    effectiveRow.category ?? 'CHECKLIST'
  ).toUpperCase();

  const categoryDefaults = useMemo(
    () =>
      getCategoryCompletionDefaults(
        categorySettingsByKey.get(selectedCategoryKey)
      ),
    [categorySettingsByKey, selectedCategoryKey]
  );

  useEffect(() => {
    setIntervalHoursDraft(toDraft(effectiveRow.intervalHours));
  }, [effectiveRow.intervalHours, effectiveRow.id]);

  useEffect(() => {
    setTimesPerDayDraft(toDraft(effectiveRow.timesPerDay));
  }, [effectiveRow.timesPerDay, effectiveRow.id]);

  useEffect(() => {
    setIntervalDaysDraft(toDraft(effectiveRow.intervalDays));
  }, [effectiveRow.intervalDays, effectiveRow.id]);

  // Fill blank help text from System Settings category defaults.
  useEffect(() => {
    if (!categoryConfigs) return;
    const noteBlank = !effectiveRow.commentHelpText?.trim();
    const timeBlank = !effectiveRow.timeHelpText?.trim();
    if (!noteBlank && !timeBlank) return;

    emitChange({
      ...effectiveRow,
      commentHelpText: noteBlank
        ? categoryDefaults.commentHelpText
        : effectiveRow.commentHelpText,
      timeHelpText: timeBlank
        ? categoryDefaults.timeHelpText
        : effectiveRow.timeHelpText
    });
    // Only when category settings become available / category key changes
    // (omit emitChange / effectiveRow text to avoid loops on every keystroke).
  }, [
    categoryConfigs,
    selectedCategoryKey,
    effectiveRow.id,
    categoryDefaults.commentHelpText,
    categoryDefaults.timeHelpText
  ]);

  if (!effectiveRow.actionable) return null;

  const frequencyOptions: FrequencyOption[] = CARE_PLAN_FREQUENCY_KINDS.map(
    (value) => ({
      value,
      label: t(`form.carePlanTable.frequencyKinds.${value}`)
    })
  );
  const selected =
    frequencyOptions.find((o) => o.value === kind) ?? frequencyOptions[0];

  const dayOfWeekOptions: DayOfWeekOption[] = [
    { value: '', label: t('form.carePlanTable.anyDayOfWeek') },
    ...CARE_PLAN_DAYS_OF_WEEK.map((value) => ({
      value: String(value),
      label: t(`form.carePlanTable.daysOfWeek.${value}`)
    }))
  ];
  const selectedDayOfWeek =
    dayOfWeekOptions.find(
      (o) =>
        o.value ===
        (effectiveRow.dayOfWeek != null ? String(effectiveRow.dayOfWeek) : '')
    ) ?? dayOfWeekOptions[0];

  const timingError = validateCarePlanTiming(effectiveRow);

  const selectedCategory =
    categoryOptions.find((opt) => opt.value === selectedCategoryKey) ??
    categoryOptions[0] ??
    FALLBACK_CATEGORIES[0];

  const applyCategoryChange = (match: CategoryOption) => {
    const defaults = getCategoryCompletionDefaults(
      categorySettingsByKey.get(match.value)
    );
    emitChange({
      ...effectiveRow,
      category: match.value,
      categoryColor: match.color,
      commentRequired: defaults.commentRequired,
      timeRequired: defaults.timeRequired,
      commentHelpText: defaults.commentHelpText,
      timeHelpText: defaults.timeHelpText
    });
  };

  const commitIntervalHours = () => {
    const parsed = parseDraft(intervalHoursDraft);
    setIntervalHoursDraft(toDraft(parsed));
    emitChange({ ...effectiveRow, intervalHours: parsed });
  };

  const commitTimesPerDay = () => {
    const parsed = parseDraft(timesPerDayDraft);
    setTimesPerDayDraft(toDraft(parsed));
    emitChange({ ...effectiveRow, timesPerDay: parsed });
  };

  const commitIntervalDays = () => {
    const parsed = parseDraft(intervalDaysDraft);
    setIntervalDaysDraft(toDraft(parsed));
    emitChange({ ...effectiveRow, intervalDays: parsed });
  };

  const noteHelpText =
    effectiveRow.commentHelpText?.trim() || categoryDefaults.commentHelpText;
  const timeHelpText =
    effectiveRow.timeHelpText?.trim() || categoryDefaults.timeHelpText;

  return (
    <div className="mt-2 flex w-full flex-col gap-2">
      <Select
        label={t('form.carePlanTable.frequency')}
        labelClassName="text-[11px] font-medium text-muted-foreground mb-1 leading-4"
        placeholder={t('form.carePlanTable.selectFrequency')}
        options={frequencyOptions}
        value={selected}
        onChange={(opt) => {
          const value = (opt as FrequencyOption | null)?.value;
          const nextKind = value ?? 'ONCE_PER_SHIFT';
          emitChange({
            ...effectiveRow,
            frequencyKind: nextKind,
            // Keep only the settings of the new timing; drop free-text timing.
            ...timingParamsForKind(nextKind, effectiveRow),
            frequency: undefined
          });
        }}
        portalRootId={portalRootId}
        isSearchable={false}
        parentClassName="w-full !gap-0"
        StylesConfig={compactSelectStyles}
      />

      {kind === 'EVERY_X_DAYS' && (
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-muted-foreground">
            {t('form.carePlanTable.intervalDays')}
          </label>
          <input
            type="number"
            min={CARE_PLAN_INTERVAL_DAYS_MIN}
            max={CARE_PLAN_INTERVAL_DAYS_MAX}
            step={1}
            aria-required
            aria-label={t('form.carePlanTable.intervalDays')}
            aria-invalid={timingError === 'intervalDaysRequired'}
            className={numberInputClassName}
            placeholder="e.g. 3"
            value={intervalDaysDraft}
            onChange={(e) => setIntervalDaysDraft(e.target.value)}
            onBlur={commitIntervalDays}
          />
        </div>
      )}

      {kind === 'WEEKLY' && (
        <Select
          label={t('form.carePlanTable.dayOfWeek')}
          labelClassName="text-[11px] font-medium text-muted-foreground mb-1 leading-4"
          options={dayOfWeekOptions}
          value={selectedDayOfWeek}
          onChange={(opt) => {
            const value = (opt as DayOfWeekOption | null)?.value ?? '';
            emitChange({
              ...effectiveRow,
              dayOfWeek: value === '' ? null : Number(value)
            });
          }}
          portalRootId={portalRootId}
          isSearchable={false}
          parentClassName="w-full !gap-0"
          StylesConfig={dayOfWeekSelectStyles}
        />
      )}

      {kind === 'EVERY_N_HOURS' && (
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-muted-foreground">
            {t('form.carePlanTable.hoursBetween')}
          </label>
          <input
            type="number"
            min={1}
            className={numberInputClassName}
            placeholder="e.g. 4"
            value={intervalHoursDraft}
            onChange={(e) => setIntervalHoursDraft(e.target.value)}
            onBlur={commitIntervalHours}
          />
        </div>
      )}

      {kind === 'N_TIMES_PER_DAY' && (
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-muted-foreground">
            {t('form.carePlanTable.timesPerDay')}
          </label>
          <input
            type="number"
            min={1}
            className={numberInputClassName}
            placeholder="e.g. 2"
            value={timesPerDayDraft}
            onChange={(e) => setTimesPerDayDraft(e.target.value)}
            onBlur={commitTimesPerDay}
          />
        </div>
      )}

      {timingError ? (
        <p role="alert" className="text-[11px] leading-4 text-red">
          {t(`form.carePlanTable.timingErrors.${timingError}`, {
            min: CARE_PLAN_INTERVAL_DAYS_MIN,
            max: CARE_PLAN_INTERVAL_DAYS_MAX
          })}
        </p>
      ) : null}

      {!hideCategory ? (
        <div className="flex flex-col gap-1">
          <Select
            label="Category"
            labelClassName="text-[11px] font-medium text-muted-foreground mb-1 leading-4"
            placeholder="Select category"
            options={categoryOptions}
            value={selectedCategory}
            onChange={(opt) => {
              if (disableCategoryChange) return;
              const selectedOpt = opt as CategoryOption | null;
              const value = selectedOpt?.value ?? 'CHECKLIST';
              const match =
                categoryOptions.find((o) => o.value === value) ??
                FALLBACK_CATEGORIES[0];
              applyCategoryChange(match);
            }}
            portalRootId={portalRootId}
            isSearchable={false}
            isDisabled={disableCategoryChange}
            parentClassName="w-full !gap-0"
            StylesConfig={categorySelectStyles}
          />
          <p className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <span
              className="inline-block h-3 w-3 rounded border border-border"
              style={{ backgroundColor: selectedCategory.color }}
              aria-hidden
            />
            Shade from System Settings
          </p>
        </div>
      ) : null}

      <label className="flex cursor-pointer items-center gap-1.5 pt-0.5">
        <input
          type="checkbox"
          className="checkbox_icon size-3 cursor-pointer appearance-none rounded border-2 border-border bg-input-background checked:border-primary checked:bg-primary"
          checked={effectiveRow.commentRequired ?? false}
          onChange={(e) => {
            const checked = e.target.checked;
            emitChange({
              ...effectiveRow,
              commentRequired: checked,
              commentHelpText: checked
                ? effectiveRow.commentHelpText?.trim() ||
                  categoryDefaults.commentHelpText
                : effectiveRow.commentHelpText
            });
          }}
        />
        <span className="text-[11px] text-muted-foreground leading-4">
          Require note on completion
        </span>
      </label>

      {(effectiveRow.commentRequired ?? false) && (
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-muted-foreground">
            Note help text
          </label>
          <input
            type="text"
            className={numberInputClassName}
            value={noteHelpText}
            onChange={(e) =>
              emitChange({
                ...effectiveRow,
                commentHelpText: e.target.value
              })
            }
          />
        </div>
      )}

      <label className="flex cursor-pointer items-center gap-1.5 pt-0.5">
        <input
          type="checkbox"
          className="checkbox_icon size-3 cursor-pointer appearance-none rounded border-2 border-border bg-input-background checked:border-primary checked:bg-primary"
          checked={effectiveRow.timeRequired ?? false}
          onChange={(e) => {
            const checked = e.target.checked;
            emitChange({
              ...effectiveRow,
              timeRequired: checked,
              timeHelpText: checked
                ? effectiveRow.timeHelpText?.trim() ||
                  categoryDefaults.timeHelpText
                : effectiveRow.timeHelpText
            });
          }}
        />
        <span className="text-[11px] text-muted-foreground leading-4">
          Require time on completion
        </span>
      </label>

      {(effectiveRow.timeRequired ?? false) && (
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-medium text-muted-foreground">
            Time help text
          </label>
          <input
            type="text"
            className={numberInputClassName}
            value={timeHelpText}
            onChange={(e) =>
              emitChange({
                ...effectiveRow,
                timeHelpText: e.target.value
              })
            }
          />
        </div>
      )}
    </div>
  );
}
