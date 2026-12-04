import { useEffect, useState } from 'react';

import type { ExtractedShiftFormFieldDTO } from '@api/types/shiftForm.dto';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

import type { ShiftFormIntervalEntry } from './shiftFormExtractionConfig';
import {
  applyIntervalFieldEntries,
  getIntervalEntries,
  normalizeExtractionDate,
  parseIntervalEntriesFromValueText,
  validateIntervalEntries,
  validateIntervalEntriesWithinShiftBounds
} from './shiftFormExtractionUtils';
import { getShiftFormFieldLabel } from './shiftFormExtractionLabels';

type ShiftFormIntervalEditModalProps = {
  isOpen: boolean;
  field: ExtractedShiftFormFieldDTO | null;
  shiftDate?: string;
  shiftStartTime?: string;
  shiftEndTime?: string;
  timezone?: string;
  onClose: () => void;
  onSave: (field: ExtractedShiftFormFieldDTO) => void;
};

const createEmptyEntry = (): ShiftFormIntervalEntry => ({
  id: crypto.randomUUID(),
  startTime: '',
  endTime: ''
});

const ShiftFormIntervalEditModal = ({
  isOpen,
  field,
  shiftDate,
  shiftStartTime,
  shiftEndTime,
  timezone = 'UTC',
  onClose,
  onSave
}: ShiftFormIntervalEditModalProps) => {
  const { t } = useTranslation(['users', 'common']);
  const [entries, setEntries] = useState<ShiftFormIntervalEntry[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen || !field) return;
    setError('');
    const structured = getIntervalEntries(field);
    const parsed =
      structured.length > 0
        ? structured
        : parseIntervalEntriesFromValueText(field.value);
    setEntries(parsed.length > 0 ? parsed : [createEmptyEntry()]);
  }, [field, isOpen]);

  if (!field) return null;

  const label = getShiftFormFieldLabel(field.key);

  const updateEntry = (
    id: string,
    patch: Partial<Pick<ShiftFormIntervalEntry, 'startTime' | 'endTime'>>
  ) => {
    setEntries((prev) =>
      prev.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry))
    );
    if (error) setError('');
  };

  const removeEntry = (id: string) => {
    setEntries((prev) => {
      const next = prev.filter((entry) => entry.id !== id);
      return next.length > 0 ? next : [createEmptyEntry()];
    });
  };

  const handleSave = () => {
    const hasPartialRow = entries.some(
      (entry) =>
        (entry.startTime.trim() && !entry.endTime.trim()) ||
        (!entry.startTime.trim() && entry.endTime.trim())
    );
    if (hasPartialRow) {
      setError(t('modals.completedShifts.extractIntervalPartial'));
      return;
    }

    const normalized = entries.filter(
      (entry) => entry.startTime.trim() && entry.endTime.trim()
    );
    const hadPreviousData =
      getIntervalEntries(field).length > 0 ||
      Boolean(String(field.value ?? '').trim());

    if (normalized.length === 0) {
      if (hadPreviousData) {
        onSave(applyIntervalFieldEntries(field, []));
        onClose();
        return;
      }
      setError(t('modals.completedShifts.extractIntervalEmpty'));
      return;
    }

    const validationError = validateIntervalEntries(normalized);
    if (validationError) {
      setError(validationError);
      return;
    }

    const normalizedDate = normalizeExtractionDate(shiftDate ?? '');
    if (normalizedDate && shiftStartTime?.trim() && shiftEndTime?.trim()) {
      const withinShiftError = validateIntervalEntriesWithinShiftBounds(
        normalized,
        normalizedDate,
        shiftStartTime,
        shiftEndTime,
        timezone,
        t('modals.completedShifts.extractIntervalOutsideShift')
      );
      if (withinShiftError) {
        setError(withinShiftError);
        return;
      }
    }

    onSave(applyIntervalFieldEntries(field, normalized));
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('modals.completedShifts.extractEditIntervalTitle', { label })}
      width="md"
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
        <p className="text-sm text-muted-foreground">
          {t('modals.completedShifts.extractEditIntervalHint')}
        </p>

        {entries.map((entry, index) => (
          <div
            key={entry.id}
            className="grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-[1fr_1fr_auto]"
          >
            <InputField
              type="time"
              label={t('modals.completedShifts.extractIntervalStart')}
              value={entry.startTime}
              onChange={(event) =>
                updateEntry(entry.id, { startTime: event.target.value })
              }
            />
            <InputField
              type="time"
              label={t('modals.completedShifts.extractIntervalEnd')}
              value={entry.endTime}
              onChange={(event) =>
                updateEntry(entry.id, { endTime: event.target.value })
              }
            />
            <div className="flex items-end pb-1">
              <button
                type="button"
                onClick={() => removeEntry(entry.id)}
                disabled={entries.length === 1 && index === 0}
                className="rounded-md p-2 hover:bg-muted/80 disabled:opacity-40"
                aria-label={t('modals.completedShifts.extractRemoveInterval')}
              >
                <Icon
                  name="close"
                  className="icon-wrapper h-4 w-4 text-muted-foreground"
                />
              </button>
            </div>
          </div>
        ))}

        <Button
          type="button"
          variant="outline"
          title={t('modals.completedShifts.extractAddInterval')}
          onClick={() => setEntries((prev) => [...prev, createEmptyEntry()])}
          parentClassName="self-start"
        />

        {error ? <p className="text-xs text-destructive">{error}</p> : null}
      </div>
    </Modal>
  );
};

export default ShiftFormIntervalEditModal;
