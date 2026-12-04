import { useMemo, useState } from 'react';

import type {
  ExtractedShiftFormFieldDTO,
  ShiftFormExtractionDTO
} from '@api/types/shiftForm.dto';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import ShiftFormFieldEditModal from './ShiftFormFieldEditModal';
import ShiftFormIntervalEditModal from './ShiftFormIntervalEditModal';
import { INTERVAL_FIELD_KEYS } from './shiftFormExtractionConfig';
import {
  formatIntervalEntriesDisplay,
  getExtractionScalarValue,
  getScalarReviewFields,
  isShiftFormFieldRequired,
  updateExtractionField
} from './shiftFormExtractionUtils';
import {
  formatShiftFormFieldValue,
  getShiftFormFieldLabel,
  isChecklistExtractionField
} from './shiftFormExtractionLabels';

type ShiftFormExtractionReviewProps = {
  extraction: ShiftFormExtractionDTO;
  clientName?: string;
  fieldLabelMap?: Record<string, string>;
  fieldErrors?: Record<string, string>;
  timezone?: string;
  onExtractionChange: (extraction: ShiftFormExtractionDTO) => void;
};

const ShiftFormExtractionReview = ({
  extraction,
  clientName,
  fieldLabelMap,
  fieldErrors = {},
  timezone = 'UTC',
  onExtractionChange
}: ShiftFormExtractionReviewProps) => {
  const { t } = useTranslation('users');
  const [editingField, setEditingField] = useState<ExtractedShiftFormFieldDTO | null>(
    null
  );
  const [editingIsChecklist, setEditingIsChecklist] = useState(false);

  const scalarFields = getScalarReviewFields(extraction);
  const checklistFields = extraction.fields.filter((field) =>
    isChecklistExtractionField(field.key)
  );

  const fieldByKey = useMemo(
    () => new Map(extraction.fields.map((field) => [field.key, field])),
    [extraction.fields]
  );

  const openEditor = (field: ExtractedShiftFormFieldDTO, isChecklist: boolean) => {
    setEditingField(field);
    setEditingIsChecklist(isChecklist);
  };

  const handleFieldSave = (updatedField: ExtractedShiftFormFieldDTO) => {
    onExtractionChange(
      updateExtractionField(extraction, updatedField.key, () => updatedField)
    );
  };

  const renderFieldValue = (field: ExtractedShiftFormFieldDTO) => {
    if (INTERVAL_FIELD_KEYS.has(field.key)) {
      return formatIntervalEntriesDisplay(field);
    }
    return formatShiftFormFieldValue(field);
  };

  const renderFieldRow = (
    field: ExtractedShiftFormFieldDTO,
    isChecklist: boolean
  ) => {
    const label =
      fieldLabelMap?.[field.key] ?? getShiftFormFieldLabel(field.key);
    const required = !isChecklist && isShiftFormFieldRequired(field.key);
    const error = fieldErrors[field.key];
    return (
      <li
        key={field.key}
        className={clsx(
          'px-4 py-3 text-sm',
          error && 'bg-destructive/5'
        )}
      >
        <div className="grid gap-2 sm:grid-cols-[minmax(0,180px)_1fr_auto] sm:items-start">
          <span className="font-medium text-foreground">
            {label}
            {required ? (
              <span className="ml-0.5 text-destructive" aria-hidden="true">
                *
              </span>
            ) : null}
          </span>
          <span
            className={clsx(
              'min-w-0 text-muted-foreground',
              error && 'text-destructive'
            )}
          >
            {renderFieldValue(field)}
          </span>
          <button
            type="button"
            onClick={() => openEditor(field, isChecklist)}
            className="justify-self-start rounded-md p-1.5 hover:bg-muted/80 sm:justify-self-end"
            aria-label={t('modals.completedShifts.extractEditFieldAria', {
              label
            })}
          >
            <Icon
              name="edit"
              className="icon-wrapper h-4 w-4 text-muted-foreground"
            />
          </button>
        </div>
        {!isChecklist ? (
          <span className="mt-1 block text-xs text-muted-foreground">
            {t('modals.completedShifts.extractFieldMeta', {
              state: field.state,
              confidence: Math.round(field.confidence * 100)
            })}
          </span>
        ) : null}
        {error ? (
          <p className="mt-1 text-xs text-destructive">{error}</p>
        ) : null}
      </li>
    );
  };

  const intervalField =
    editingField && INTERVAL_FIELD_KEYS.has(editingField.key)
      ? fieldByKey.get(editingField.key) ?? editingField
      : null;

  const scalarField =
    editingField && !INTERVAL_FIELD_KEYS.has(editingField.key)
      ? fieldByKey.get(editingField.key) ?? editingField
      : null;

  return (
    <>
      <div className="flex flex-col gap-4">
        <div
          className={clsx(
            'rounded-lg border px-4 py-3 text-sm',
            extraction.summary.review_required
              ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-900/20 dark:text-amber-100'
              : 'border-green-300 bg-green-50 text-green-900 dark:border-green-700 dark:bg-green-900/20 dark:text-green-100'
          )}
        >
          <p className="font-semibold">
            {extraction.summary.review_required
              ? t('modals.completedShifts.extractReviewRequired')
              : t('modals.completedShifts.extractReviewReady')}
          </p>
          {clientName ? (
            <p className="mt-1 text-current/80">
              {t('modals.completedShifts.extractClient', { clientName })}
            </p>
          ) : null}
          <p className="mt-1 text-current/80">
            {t('modals.completedShifts.extractPageCount', {
              count: extraction.summary.page_count
            })}
          </p>
        </div>

        {extraction.summary.warnings.length > 0 ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3 dark:border-amber-800 dark:bg-amber-900/10">
            <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
              {t('modals.completedShifts.extractWarningsTitle')}
            </p>
            <ul className="mt-2 list-disc pl-5 text-sm text-amber-800 dark:text-amber-300">
              {extraction.summary.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="rounded-lg border border-border overflow-hidden">
          <div className="border-b border-border bg-muted/40 px-4 py-2">
            <h4 className="text-sm font-semibold text-foreground">
              {t('modals.completedShifts.extractStandardFields')}
            </h4>
          </div>
          <ul className="divide-y divide-border">
            {scalarFields.map((field) => renderFieldRow(field, false))}
          </ul>
        </div>

        {checklistFields.length > 0 ? (
          <div className="rounded-lg border border-border overflow-hidden">
            <div className="border-b border-border bg-muted/40 px-4 py-2">
              <h4 className="text-sm font-semibold text-foreground">
                {t('modals.completedShifts.extractChecklistFields')}
              </h4>
            </div>
            <ul className="divide-y divide-border">
              {checklistFields.map((field) => renderFieldRow(field, true))}
            </ul>
          </div>
        ) : null}
      </div>

      <ShiftFormIntervalEditModal
        isOpen={Boolean(intervalField)}
        field={intervalField}
        shiftDate={String(getExtractionScalarValue(extraction, 'date') ?? '')}
        shiftStartTime={String(
          getExtractionScalarValue(extraction, 'start_time') ?? ''
        )}
        shiftEndTime={String(
          getExtractionScalarValue(extraction, 'end_time') ?? ''
        )}
        timezone={timezone}
        onClose={() => setEditingField(null)}
        onSave={handleFieldSave}
      />

      <ShiftFormFieldEditModal
        isOpen={Boolean(scalarField)}
        field={scalarField}
        fieldLabel={
          scalarField
            ? fieldLabelMap?.[scalarField.key] ??
              getShiftFormFieldLabel(scalarField.key)
            : undefined
        }
        isChecklist={editingIsChecklist}
        onClose={() => setEditingField(null)}
        onSave={handleFieldSave}
      />
    </>
  );
};

export default ShiftFormExtractionReview;
