import { useMemo } from 'react';

import { useGetSystemConfigByCategory } from '@api/systemConfig';
import { SystemConfigItem } from '@api/types/systemConfig.dto';
import {
  DEFAULT_COMMENT_HELP_TEXT,
  DEFAULT_TIME_HELP_TEXT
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
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import type { CarePlanItemFormRow } from './CarePlanFrequencyEditor';
import type { CarePlanSelectedField } from './CarePlanSelectedItemsList';
import type { CarePlanFrequencyKind } from '@api/types/shiftCarePlan.dto';
import type { CreateClientSchemaType } from '@schema/clientSchema';

type CarePlanRow = NonNullable<CreateClientSchemaType['carePlanItems']>[number];

export const CARE_PLAN_TABLE_FREQUENCY_KINDS: readonly CarePlanFrequencyKind[] =
  CARE_PLAN_FREQUENCY_KINDS;

interface CarePlanSelectedItemsTableProps {
  items: CarePlanSelectedField[];
  editingIndex: number | null;
  editLabel: string;
  onEditLabelChange: (value: string) => void;
  onStartEdit: (index: number, label: string) => void;
  onCommitEdit: (index: number) => void;
  onCancelEdit: () => void;
  onRemove: (index: number) => void;
  onUpdate: (index: number, row: CarePlanRow) => void;
  parseLabel: (label: unknown) => string;
  onViewDocumentLink?: (args: {
    itemLabel: string;
    documentLink: NonNullable<CarePlanItemFormRow['documentLink']>;
  }) => void;
}

const cellInputClassName = clsx(
  'w-full min-w-0 rounded-8px border border-border bg-input-background px-2 py-1 text-xs text-foreground',
  'placeholder:text-muted-foreground focus:outline-1 focus:outline-primary'
);

const checkboxClassName =
  'checkbox_icon size-3.5 cursor-pointer appearance-none rounded border-2 border-border bg-input-background checked:border-primary checked:bg-primary';

const headerCellClassName =
  'sticky top-0 z-10 whitespace-nowrap border-b border-r border-border bg-muted px-2 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground last:border-r-0';

const bodyCellClassName =
  'border-b border-r border-border px-2 py-1.5 align-middle last:border-r-0';

const toNumberOrUndefined = parseTimingNumber;

/**
 * Spreadsheet-style editor for a client's selected care supports: one row per
 * item and one column per option (frequency, note / time requirements and
 * their help text), replacing the stacked per-item cards in "Show X more".
 */
const CarePlanSelectedItemsTable = ({
  items,
  editingIndex,
  editLabel,
  onEditLabelChange,
  onStartEdit,
  onCommitEdit,
  onCancelEdit,
  onRemove,
  onUpdate,
  parseLabel,
  onViewDocumentLink
}: CarePlanSelectedItemsTableProps) => {
  const { t } = useTranslation('clients');
  const { data: categoryConfigs } = useGetSystemConfigByCategory(
    SYSTEM_CONFIG_CATEGORY.CARE_PLAN_CATEGORY
  );

  const categoryLabelByKey = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of (categoryConfigs as SystemConfigItem[] | undefined) ??
      []) {
      const key = String(item.metadata?.key || item.label)
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
      if (key) map.set(key, item.label);
    }
    return map;
  }, [categoryConfigs]);

  const updateRow = (
    index: number,
    field: CarePlanSelectedField,
    patch: Partial<CarePlanRow>
  ) => {
    // Same shape the stacked list sends: the field-array row plus the patch.
    onUpdate(index, {
      ...field,
      ...patch,
      frequency: patch.frequency ?? field.frequency ?? ''
    } as CarePlanRow);
  };

  return (
    <div className="max-h-[70vh] overflow-auto">
      <table className="w-full min-w-[1080px] border-separate border-spacing-0 text-xs">
        <thead>
          <tr>
            <th className={clsx(headerCellClassName, 'left-0 z-20 min-w-56')}>
              {t('form.carePlanTable.item')}
            </th>
            <th className={headerCellClassName}>
              {t('form.carePlanTable.category')}
            </th>
            <th className={headerCellClassName}>
              {t('form.carePlanTable.frequency')}
            </th>
            <th className={headerCellClassName}>
              {t('form.carePlanTable.repeat')}
            </th>
            <th className={clsx(headerCellClassName, 'text-center')}>
              {t('form.carePlanTable.notesRequired')}
            </th>
            <th className={headerCellClassName}>
              {t('form.carePlanTable.noteHelpText')}
            </th>
            <th className={clsx(headerCellClassName, 'text-center')}>
              {t('form.carePlanTable.timeRequired')}
            </th>
            <th className={headerCellClassName}>
              {t('form.carePlanTable.timeHelpText')}
            </th>
            <th className={clsx(headerCellClassName, 'text-right')}>
              {t('form.carePlanTable.actions')}
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((field, index) => {
            const label = parseLabel(field.label);
            const kind = (field.frequencyKind ??
              'ONCE_PER_SHIFT') as CarePlanFrequencyKind;
            const timingError = validateCarePlanTiming(field);
            const categoryKey = (field.category ?? 'CHECKLIST').toUpperCase();
            const isEditing = editingIndex === index;
            return (
              <tr key={field._key} className="bg-card hover:bg-muted/20">
                <td
                  className={clsx(
                    bodyCellClassName,
                    'sticky left-0 z-[1] bg-card'
                  )}
                >
                  {isEditing ? (
                    <input
                      autoFocus
                      aria-label={t('form.carePlanTable.item')}
                      className={cellInputClassName}
                      value={editLabel}
                      onChange={(e) => onEditLabelChange(e.target.value)}
                      onBlur={() => onCommitEdit(index)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          onCommitEdit(index);
                        }
                        if (e.key === 'Escape') {
                          e.preventDefault();
                          onCancelEdit();
                        }
                      }}
                    />
                  ) : (
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="min-w-0 flex-1 truncate font-semibold text-foreground">
                        {label}
                      </span>
                      {field.documentLink && onViewDocumentLink ? (
                        <button
                          type="button"
                          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-1.5 py-0.5 text-10px font-semibold uppercase text-primary hover:bg-primary/15"
                          onClick={() =>
                            onViewDocumentLink({
                              itemLabel: label,
                              documentLink: field.documentLink!
                            })
                          }
                        >
                          <Icon name="link" className="icon-wrapper h-3 w-3" />
                          Linked
                        </button>
                      ) : null}
                    </div>
                  )}
                </td>
                <td className={bodyCellClassName}>
                  <div className="flex items-center gap-1.5 whitespace-nowrap">
                    <span
                      aria-hidden
                      className="inline-block h-3 w-3 shrink-0 rounded border border-border"
                      style={{
                        backgroundColor: field.categoryColor ?? '#E5E7EB'
                      }}
                    />
                    <span className="text-foreground">
                      {categoryLabelByKey.get(categoryKey) ?? categoryKey}
                    </span>
                  </div>
                </td>
                <td className={bodyCellClassName}>
                  <select
                    aria-label={t('form.carePlanTable.frequencyFor', {
                      label
                    })}
                    className={cellInputClassName}
                    value={kind}
                    onChange={(e) => {
                      const nextKind = e.target.value as CarePlanFrequencyKind;
                      updateRow(index, field, {
                        frequencyKind: nextKind,
                        // Keep only the settings of the new timing.
                        ...timingParamsForKind(nextKind, field),
                        frequency: ''
                      });
                    }}
                  >
                    {CARE_PLAN_TABLE_FREQUENCY_KINDS.map((value) => (
                      <option key={value} value={value}>
                        {t(`form.carePlanTable.frequencyKinds.${value}`)}
                      </option>
                    ))}
                  </select>
                </td>
                <td className={bodyCellClassName}>
                  {kind === 'WEEKLY' ? (
                    <select
                      aria-label={t('form.carePlanTable.dayOfWeekFor', {
                        label
                      })}
                      className={clsx(cellInputClassName, 'w-32')}
                      value={field.dayOfWeek != null ? String(field.dayOfWeek) : ''}
                      onChange={(e) =>
                        updateRow(index, field, {
                          dayOfWeek:
                            e.target.value === ''
                              ? null
                              : Number(e.target.value)
                        })
                      }
                    >
                      <option value="">
                        {t('form.carePlanTable.anyDayOfWeek')}
                      </option>
                      {CARE_PLAN_DAYS_OF_WEEK.map((day) => (
                        <option key={day} value={String(day)}>
                          {t(`form.carePlanTable.daysOfWeek.${day}`)}
                        </option>
                      ))}
                    </select>
                  ) : kind === 'EVERY_X_DAYS' ? (
                    <div className="flex flex-col gap-0.5">
                      <input
                        key={`${kind}-${String(field.intervalDays)}`}
                        type="number"
                        min={CARE_PLAN_INTERVAL_DAYS_MIN}
                        max={CARE_PLAN_INTERVAL_DAYS_MAX}
                        step={1}
                        aria-required
                        aria-label={t('form.carePlanTable.intervalDaysFor', {
                          label
                        })}
                        aria-invalid={timingError === 'intervalDaysRequired'}
                        placeholder={t('form.carePlanTable.intervalDays')}
                        className={clsx(
                          cellInputClassName,
                          'w-24',
                          timingError === 'intervalDaysRequired' &&
                            'border-red'
                        )}
                        defaultValue={field.intervalDays ?? ''}
                        onBlur={(e) =>
                          updateRow(index, field, {
                            intervalDays: toNumberOrUndefined(e.target.value)
                          })
                        }
                      />
                      {timingError === 'intervalDaysRequired' ? (
                        <span role="alert" className="text-[10px] text-red">
                          {t('form.carePlanTable.timingErrors.intervalDaysRequired', {
                            min: CARE_PLAN_INTERVAL_DAYS_MIN,
                            max: CARE_PLAN_INTERVAL_DAYS_MAX
                          })}
                        </span>
                      ) : null}
                    </div>
                  ) : kind === 'EVERY_N_HOURS' || kind === 'N_TIMES_PER_DAY' ? (
                    <input
                      // Re-mount when the stored value changes so the draft resets.
                      key={`${kind}-${String(
                        kind === 'EVERY_N_HOURS'
                          ? field.intervalHours
                          : field.timesPerDay
                      )}`}
                      type="number"
                      min={1}
                      aria-label={
                        kind === 'EVERY_N_HOURS'
                          ? t('form.carePlanTable.hoursBetween')
                          : t('form.carePlanTable.timesPerDay')
                      }
                      placeholder={
                        kind === 'EVERY_N_HOURS'
                          ? t('form.carePlanTable.hoursBetween')
                          : t('form.carePlanTable.timesPerDay')
                      }
                      className={clsx(cellInputClassName, 'w-24')}
                      defaultValue={
                        (kind === 'EVERY_N_HOURS'
                          ? field.intervalHours
                          : field.timesPerDay) ?? ''
                      }
                      onBlur={(e) => {
                        const parsed = toNumberOrUndefined(e.target.value);
                        updateRow(
                          index,
                          field,
                          kind === 'EVERY_N_HOURS'
                            ? { intervalHours: parsed }
                            : { timesPerDay: parsed }
                        );
                      }}
                    />
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
                <td className={clsx(bodyCellClassName, 'text-center')}>
                  <input
                    type="checkbox"
                    aria-label={t('form.carePlanTable.notesRequiredFor', {
                      label
                    })}
                    className={checkboxClassName}
                    checked={field.commentRequired ?? false}
                    onChange={(e) =>
                      updateRow(index, field, {
                        commentRequired: e.target.checked,
                        commentHelpText:
                          field.commentHelpText?.trim() ||
                          DEFAULT_COMMENT_HELP_TEXT
                      })
                    }
                  />
                </td>
                <td className={bodyCellClassName}>
                  <input
                    type="text"
                    aria-label={t('form.carePlanTable.noteHelpText')}
                    className={cellInputClassName}
                    disabled={!field.commentRequired}
                    placeholder={DEFAULT_COMMENT_HELP_TEXT}
                    value={field.commentHelpText ?? ''}
                    onChange={(e) =>
                      updateRow(index, field, {
                        commentHelpText: e.target.value
                      })
                    }
                  />
                </td>
                <td className={clsx(bodyCellClassName, 'text-center')}>
                  <input
                    type="checkbox"
                    aria-label={t('form.carePlanTable.timeRequiredFor', {
                      label
                    })}
                    className={checkboxClassName}
                    checked={field.timeRequired ?? false}
                    onChange={(e) =>
                      updateRow(index, field, {
                        timeRequired: e.target.checked,
                        timeHelpText:
                          field.timeHelpText?.trim() || DEFAULT_TIME_HELP_TEXT
                      })
                    }
                  />
                </td>
                <td className={bodyCellClassName}>
                  <input
                    type="text"
                    aria-label={t('form.carePlanTable.timeHelpText')}
                    className={cellInputClassName}
                    disabled={!field.timeRequired}
                    placeholder={DEFAULT_TIME_HELP_TEXT}
                    value={field.timeHelpText ?? ''}
                    onChange={(e) =>
                      updateRow(index, field, {
                        timeHelpText: e.target.value
                      })
                    }
                  />
                </td>
                <td className={clsx(bodyCellClassName, 'text-right')}>
                  <div className="flex items-center justify-end gap-0.5">
                    <Button
                      type="button"
                      variant="none"
                      className="p-1! min-w-0"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() =>
                        isEditing ? onCommitEdit(index) : onStartEdit(index, label)
                      }
                      icon={
                        <Icon
                          name={isEditing ? 'validcheck' : 'edit'}
                          className="icon-wrapper h-4 w-4 text-primary"
                        />
                      }
                      aria-label={
                        isEditing
                          ? t('form.saveCarePlanItem')
                          : t('form.editCarePlanItem', {
                              defaultValue: 'Edit item'
                            })
                      }
                    />
                    <Button
                      type="button"
                      variant="none"
                      className="p-1! min-w-0"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => onRemove(index)}
                      icon={
                        <Icon
                          name="delete"
                          className="icon-wrapper h-4 w-4 text-red"
                        />
                      }
                      aria-label={t('form.removeCarePlanItem', {
                        defaultValue: 'Remove item'
                      })}
                    />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default CarePlanSelectedItemsTable;
