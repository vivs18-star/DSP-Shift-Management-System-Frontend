import { useState } from 'react';

import {
  CHECKLIST_CHANGE_REASON_MAX_LENGTH,
  stableStringify,
  validateChecklistChangeReason,
  type ChecklistFieldChange,
  type ChecklistItemChange
} from '@features/admin/Clients/utils/clientChecklistChangeUtils';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import TextArea from '@lib/Common/Textarea';
import { useTranslation } from 'react-i18next';

import type { TFunction } from 'i18next';

type Translate = TFunction<['clients', 'common']>;

type Props = {
  isOpen: boolean;
  changes: ChecklistItemChange[];
  onCancel: () => void;
  onConfirm: (reason: string) => void;
};

const formatValue = (
  t: Translate,
  field: ChecklistFieldChange['field'],
  value: unknown
): string => {
  if (value === null || value === undefined || value === '') {
    return t('checklistChangeReason.values.none');
  }
  if (field === 'frequencyKind') {
    return t(`checklistGenerator.frequencies.${String(value)}`, {
      defaultValue: String(value)
    });
  }
  if (field === 'dayOfWeek' && typeof value === 'number') {
    return t(`form.carePlanTable.daysOfWeek.${value}`, {
      defaultValue: String(value)
    });
  }
  if (field === 'category') {
    return t(`checklistGenerator.categories.${String(value)}`, {
      defaultValue: String(value)
    });
  }
  if (field === 'documentLink') return t('checklistChangeReason.values.linked');
  if (typeof value === 'boolean') {
    return value
      ? t('checklistChangeReason.values.yes')
      : t('checklistChangeReason.values.no');
  }
  if (field === 'label') return `“${String(value)}”`;
  if (typeof value === 'object') return stableStringify(value);
  return String(value as string | number);
};

const describeField = (t: Translate, change: ChecklistFieldChange): string =>
  t('checklistChangeReason.fieldChange', {
    field: t(`checklistChangeReason.fields.${change.field}`),
    before: formatValue(t, change.field, change.before),
    after: formatValue(t, change.field, change.after)
  });

const describeChange = (t: Translate, change: ChecklistItemChange): string => {
  const label = change.label;
  if (change.type === 'removed') {
    return t('checklistChangeReason.removed', { label });
  }
  if (change.type === 'modified') {
    return t('checklistChangeReason.updated', { label });
  }
  return change.source === 'ai_suggestion'
    ? t('checklistChangeReason.addedAi', { label })
    : t('checklistChangeReason.added', { label });
};

/**
 * The single Save popup for checklist edits in Client Edit: lists the changes
 * and asks why they were made. The reason is required.
 */
export function ChecklistChangeReasonModal({
  isOpen,
  changes,
  onCancel,
  onConfirm
}: Props) {
  const { t } = useTranslation(['clients', 'common']);
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);

  const validation = validateChecklistChangeReason(reason);
  const errorMessage =
    touched && validation === 'required'
      ? t('checklistChangeReason.reasonRequired')
      : validation === 'tooLong'
        ? t('checklistChangeReason.reasonTooLong', {
            max: CHECKLIST_CHANGE_REASON_MAX_LENGTH
          })
        : undefined;

  const handleConfirm = () => {
    setTouched(true);
    if (validation) return;
    onConfirm(reason.trim());
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onCancel}
      title={t('checklistChangeReason.title')}
      width="md"
      parentClassName="z-[120]"
      id="checklist-change-reason-modal"
      footer={
        <div className="flex w-full justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            title={t('checklistChangeReason.cancel')}
            onClick={onCancel}
          />
          <Button
            type="button"
            variant="filled"
            title={t('checklistChangeReason.save')}
            isDisabled={validation !== null}
            onClick={handleConfirm}
          />
        </div>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          {t('checklistChangeReason.description')}
        </p>
        <div>
          <h4 className="mb-2 text-sm font-semibold text-foreground">
            {t('checklistChangeReason.changesMade')}
          </h4>
          {changes.length > 0 ? (
            <ul
              className="max-h-64 space-y-2 overflow-y-auto rounded-lg border border-border bg-muted/30 px-3 py-2 text-sm text-foreground"
              data-testid="checklist-change-list"
            >
              {changes.map((change, index) => (
                <li key={`${change.type}-${change.itemId}-${index}`}>
                  <p className="font-medium">{describeChange(t, change)}</p>
                  {change.fields.length > 0 ? (
                    <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">
                      {change.type === 'added' ? (
                        <li className="list-none -ml-5">
                          {t('checklistChangeReason.editedFromAi')}
                        </li>
                      ) : null}
                      {change.fields.map((field) => (
                        <li key={field.field}>{describeField(t, field)}</li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              {t('checklistChangeReason.noDetails')}
            </p>
          )}
        </div>
        <TextArea
          name="checklistChangeReason"
          label={t('checklistChangeReason.reason')}
          isRequired
          rows={3}
          placeholder={t('checklistChangeReason.reasonPlaceholder')}
          value={reason}
          onChange={(event) => {
            setReason(event.target.value);
            setTouched(true);
          }}
          error={errorMessage}
        />
      </div>
    </Modal>
  );
}

export default ChecklistChangeReasonModal;
