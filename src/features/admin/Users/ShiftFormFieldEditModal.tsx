import { useEffect, useState } from 'react';

import type { ExtractedShiftFormFieldDTO } from '@api/types/shiftForm.dto';
import Button from '@lib/Common/Button';
import CheckboxField from '@lib/Common/CheckBox';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import TextArea from '@lib/Common/Textarea';
import { useTranslation } from 'react-i18next';

import { getShiftFormFieldEditKind } from './shiftFormExtractionConfig';
import {
  applyChecklistFieldValue,
  applyScalarFieldValue,
  formatExtractionDateForInput,
  isShiftFormFieldRequired,
  normalizeExtractionDate
} from './shiftFormExtractionUtils';
import { getShiftFormFieldLabel } from './shiftFormExtractionLabels';

type ShiftFormFieldEditModalProps = {
  isOpen: boolean;
  field: ExtractedShiftFormFieldDTO | null;
  fieldLabel?: string;
  isChecklist: boolean;
  onClose: () => void;
  onSave: (field: ExtractedShiftFormFieldDTO) => void;
};

const ShiftFormFieldEditModal = ({
  isOpen,
  field,
  fieldLabel,
  isChecklist,
  onClose,
  onSave
}: ShiftFormFieldEditModalProps) => {
  const { t } = useTranslation(['users', 'common']);
  const [textValue, setTextValue] = useState('');
  const [boolValue, setBoolValue] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen || !field) return;

    setError('');
    if (isChecklist) {
      setCompleted(field.values?.completed === true || field.value === true);
      setComment(
        typeof field.values?.comment === 'string' ? field.values.comment : ''
      );
      return;
    }

    const editKind = getShiftFormFieldEditKind(field.key, false);
    if (editKind === 'boolean') {
      setBoolValue(
        field.value === true ||
          field.value === 'true' ||
          field.value === 'yes' ||
          field.value === 'Yes'
      );
      return;
    }

    if (editKind === 'date') {
      setTextValue(formatExtractionDateForInput(field.value));
      return;
    }

    setTextValue(field.value == null ? '' : String(field.value));
  }, [field, isChecklist, isOpen]);

  if (!field) return null;

  const label = fieldLabel ?? getShiftFormFieldLabel(field.key);
  const editKind = getShiftFormFieldEditKind(field.key, isChecklist);

  const handleSave = () => {
    if (isChecklist) {
      onSave(applyChecklistFieldValue(field, completed, comment));
      onClose();
      return;
    }

    if (editKind === 'boolean') {
      onSave(applyScalarFieldValue(field, boolValue));
      onClose();
      return;
    }

    const trimmed = textValue.trim();
    if (!trimmed && isShiftFormFieldRequired(field.key)) {
      setError(t('modals.completedShifts.extractFieldRequired'));
      return;
    }

    if (editKind === 'date' && trimmed) {
      const normalizedDate = normalizeExtractionDate(trimmed);
      if (!normalizedDate) {
        setError(t('modals.completedShifts.extractDateFormat'));
        return;
      }
      onSave(applyScalarFieldValue(field, normalizedDate));
      onClose();
      return;
    }

    onSave(applyScalarFieldValue(field, trimmed || null));
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('modals.completedShifts.extractEditFieldTitle', { label })}
      width="sm"
      footer={
        <div className="flex justify-end gap-3">
          <Button
            title={t('modals.completedShifts.uploadShiftFormsCancel')}
            variant="outline"
            onClick={onClose}
          />
          <Button
            title={t('common:buttons.save')}
            variant="filled"
            onClick={handleSave}
          />
        </div>
      }
    >
      <div className="flex flex-col gap-4 py-2">
        {isChecklist ? (
          <>
            <CheckboxField
              id={`shift-form-checklist-${field.key}-completed`}
              label={t('modals.completedShifts.extractChecklistCompleted')}
              isChecked={completed}
              onChange={(event) => setCompleted(event.target.checked)}
            />
            <TextArea
              label={t('modals.completedShifts.extractChecklistComment')}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              rows={4}
            />
          </>
        ) : editKind === 'boolean' ? (
          <CheckboxField
            id={`shift-form-field-${field.key}`}
            label={label}
            isChecked={boolValue}
            onChange={(event) => setBoolValue(event.target.checked)}
          />
        ) : editKind === 'textarea' ? (
          <TextArea
            label={label}
            value={textValue}
            onChange={(event) => setTextValue(event.target.value)}
            rows={5}
            error={error}
          />
        ) : (
          <>
            <InputField
              type={
                editKind === 'date'
                  ? 'date'
                  : editKind === 'time'
                    ? 'time'
                    : 'text'
              }
              label={label}
              value={textValue}
              onChange={(event) => {
                setTextValue(event.target.value);
                if (error) setError('');
              }}
              error={error}
            />
            {editKind === 'date' ? (
              <p className="text-xs text-muted-foreground">
                {t('modals.completedShifts.extractDateFormatHint')}
              </p>
            ) : null}
          </>
        )}
      </div>
    </Modal>
  );
};

export default ShiftFormFieldEditModal;
