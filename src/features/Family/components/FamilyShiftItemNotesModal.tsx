import { useEffect, useState } from 'react';

import { useUpsertFamilyShiftFreeformNote } from '@api/familyPortal';
import { FamilyFreeformNoteViewCard } from '@features/Family/components/FamilyFreeformNoteViewCard';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

import type { FamilyShiftFreeformNote } from '@api/repositories/familyPortal';

type FamilyShiftItemNotesModalProps = {
  isOpen: boolean;
  onClose: () => void;
  visitId: string;
  mode: 'leave' | 'view';
  itemNotes: FamilyShiftFreeformNote[];
  readOnly?: boolean;
};

export default function FamilyShiftItemNotesModal({
  isOpen,
  onClose,
  visitId,
  mode,
  itemNotes,
  readOnly = false
}: FamilyShiftItemNotesModalProps) {
  const { t } = useTranslation(['layout', 'common']);
  const primaryNote = itemNotes[0] ?? null;
  const hasExistingNote = Boolean(primaryNote?.content?.trim());
  const [content, setContent] = useState(primaryNote?.content ?? '');
  const [isEditing, setIsEditing] = useState(mode === 'leave');
  const { mutateAsync, isPending } = useUpsertFamilyShiftFreeformNote(visitId);

  useEffect(() => {
    if (!isOpen) return;
    setContent(primaryNote?.content ?? '');
    setIsEditing(mode === 'leave');
  }, [isOpen, mode, primaryNote]);

  const handleClose = () => {
    if (isPending) return;
    onClose();
  };

  const handleSubmit = async () => {
    const trimmed = content.trim();
    if (!trimmed) return;
    await mutateAsync({ content: trimmed, noteScope: 'CHECKLIST' });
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
          ? t('family.viewShiftItemNotesTitle')
          : t('family.leaveShiftItemNoteTitle')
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
              onClick={() => {
                setContent(primaryNote?.content ?? '');
                setIsEditing(true);
              }}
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
          {!hasExistingNote ? (
            <p className="text-sm text-muted-foreground">
              {t('family.noShiftItemNotes')}
            </p>
          ) : (
            itemNotes.map((note) => (
              <FamilyFreeformNoteViewCard
                key={note.id}
                content={note.content}
              />
            ))
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">
            {hasExistingNote
              ? t('family.viewShiftItemNoteBody')
              : t('family.leaveShiftItemNoteBody')}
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
