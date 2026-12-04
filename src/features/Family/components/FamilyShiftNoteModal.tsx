import { useEffect, useState } from 'react';

import { useUpsertFamilyShiftFreeformNote } from '@api/familyPortal';
import { FamilyFreeformNoteViewCard } from '@features/Family/components/FamilyFreeformNoteViewCard';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

import type { FamilyShiftFreeformNote } from '@api/repositories/familyPortal';

type FamilyShiftNoteModalProps = {
  isOpen: boolean;
  onClose: () => void;
  visitId: string;
  note?: FamilyShiftFreeformNote | null;
  mode: 'leave' | 'view';
  readOnly?: boolean;
};

export default function FamilyShiftNoteModal({
  isOpen,
  onClose,
  visitId,
  note,
  mode,
  readOnly = false
}: FamilyShiftNoteModalProps) {
  const { t } = useTranslation(['layout', 'common']);
  const [content, setContent] = useState(note?.content ?? '');
  const [isEditing, setIsEditing] = useState(mode === 'leave');
  const { mutateAsync, isPending } = useUpsertFamilyShiftFreeformNote(visitId);

  const hasExistingNote = Boolean(note?.content?.trim());

  useEffect(() => {
    if (!isOpen) return;
    setContent(note?.content ?? '');
    setIsEditing(mode === 'leave');
  }, [isOpen, mode, note]);

  const handleClose = () => {
    if (isPending) return;
    onClose();
  };

  const handleSubmit = async () => {
    const trimmed = content.trim();
    if (!trimmed || readOnly) return;
    await mutateAsync({ content: trimmed, noteScope: 'SHIFT' });
    onClose();
  };

  const showView =
    !isEditing && (readOnly || mode === 'view' || hasExistingNote);

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={
        showView
          ? t('family.viewShiftNoteTitle')
          : t('family.leaveShiftNoteTitle')
      }
      width="sm"
      footer={
        <div className="flex w-full gap-3">
          <Button
            variant="outline"
            title={showView ? t('common:buttons.close') : t('cancel')}
            onClick={handleClose}
            parentClassName="flex-1"
            className="w-full"
            isDisabled={isPending}
          />
          {showView && !readOnly ? (
            <Button
              variant="filled"
              title={t('common:buttons.edit')}
              onClick={() => setIsEditing(true)}
              parentClassName="flex-1"
              className="w-full"
            />
          ) : null}
          {!showView && !readOnly ? (
            <Button
              variant="filled"
              title={
                hasExistingNote
                  ? t('common:buttons.save')
                  : t('common:buttons.submit')
              }
              onClick={() => void handleSubmit()}
              parentClassName="flex-1"
              className="w-full"
              isLoading={isPending}
              isDisabled={isPending || !content.trim()}
            />
          ) : null}
        </div>
      }
    >
      {showView ? (
        <div className="flex flex-col gap-3">
          {hasExistingNote ? (
            <FamilyFreeformNoteViewCard content={note?.content ?? ''} />
          ) : (
            <p className="text-sm text-muted-foreground">
              {t('family.noShiftNote')}
            </p>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">
            {hasExistingNote
              ? t('family.viewShiftNoteBody')
              : t('family.leaveShiftNoteBody')}
          </p>
          <textarea
            className="min-h-[140px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
            placeholder={t('family.leaveShiftNotePlaceholder')}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            maxLength={5000}
          />
        </div>
      )}
    </Modal>
  );
}
