import { useEffect, useState } from 'react';

import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import { useTranslation } from 'react-i18next';

import VoiceTextField from './VoiceTextField';

import type { ShiftCarePlanItemDTO } from '@api/types/shiftCarePlan.dto';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  carePlanItems: ShiftCarePlanItemDTO[];
  onSubmit: (content: string, linkedItemId?: string) => Promise<void>;
};

export function ShiftEvidenceNoteModal({
  isOpen,
  onClose,
  carePlanItems,
  onSubmit
}: Props) {
  const { t } = useTranslation(['dsp', 'common']);
  const [content, setContent] = useState('');
  const [linked, setLinked] = useState<OptionTypeGlobal | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setContent('');
      setLinked(null);
    }
  }, [isOpen]);

  const itemOptions: OptionTypeGlobal[] = [
    { label: t('newShift.evidence.noLinkedItem'), value: '' },
    ...carePlanItems.map((item) => ({
      label: item.label,
      value: item.id
    }))
  ];

  const handleSave = async () => {
    const trimmed = content.trim();
    if (!trimmed) return;
    setSaving(true);
    try {
      const linkedId =
        linked?.value && String(linked.value) !== ''
          ? String(linked.value)
          : undefined;
      await onSubmit(trimmed, linkedId);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      width="sm"
      title={t('newShift.evidence.addNoteTitle')}
      footer={
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            title={t('common:buttons.cancel')}
            onClick={onClose}
          />
          <Button
            variant="filled"
            title={
              saving
                ? t('newShift.evidence.saving')
                : t('newShift.evidence.saveNote')
            }
            isDisabled={saving || !content.trim()}
            isLoading={saving}
            onClick={() => void handleSave()}
          />
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <VoiceTextField
          id="shift-evidence-note"
          placeholder={t('newShift.evidence.notePlaceholder')}
          value={content}
          onChange={setContent}
          rows={4}
        />
        {carePlanItems.length > 0 && (
          <div>
            <p className="text-xs text-muted-foreground mb-1">
              {t('newShift.evidence.linkToCarePlanItem')}
            </p>
            <Select
              options={itemOptions}
              value={linked}
              onChange={(newValue) => {
                if (!newValue || Array.isArray(newValue)) {
                  setLinked(null);
                  return;
                }
                setLinked(newValue as OptionTypeGlobal);
              }}
              placeholder={t('newShift.evidence.selectItem')}
            />
          </div>
        )}
      </div>
    </Modal>
  );
}
