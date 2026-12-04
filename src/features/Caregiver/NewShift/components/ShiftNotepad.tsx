import { useState } from 'react';

import { formatDateTime12Hour } from '@helper/dateUtils';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import type { LocalShiftEvidence } from '@/db/shiftEvidence';

import VoiceTextField from './VoiceTextField';

type Props = {
  entries: LocalShiftEvidence[];
  disabled?: boolean;
  onAdd: (content: string) => Promise<void>;
  onUpdate: (id: string, content: string) => Promise<void>;
};

export function ShiftNotepad({ entries, disabled, onAdd, onUpdate }: Props) {
  const { t } = useTranslation(['dsp', 'common']);
  const [draft, setDraft] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  const [saving, setSaving] = useState(false);

  const handleAdd = async () => {
    const trimmed = draft.trim();
    if (!trimmed || disabled) return;
    setSaving(true);
    try {
      await onAdd(trimmed);
      setDraft('');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (entry: LocalShiftEvidence) => {
    setEditingId(entry.id);
    setEditingDraft(entry.content ?? '');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingDraft('');
  };

  const handleUpdate = async () => {
    if (!editingId || disabled) return;
    const trimmed = editingDraft.trim();
    if (!trimmed) return;
    setSaving(true);
    try {
      await onUpdate(editingId, trimmed);
      cancelEdit();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <VoiceTextField
        id="shift-notepad-draft"
        label={
          <span className="text-13px font-semibold tracking-wide text-foreground sm:text-sm">
            {t('newShift.notepad.title')}
          </span>
        }
        multiline
        autoGrow
        autoGrowMaxRows={8}
        rows={2}
        placeholder={t('newShift.notepad.placeholder')}
        value={draft}
        onChange={setDraft}
        isDisabled={disabled}
        parentClassName="w-full"
        fieldClassName="inputRG min-h-[2.75rem]! py-2.5! pr-3! pb-12! text-sm! leading-5! rounded-xl! whitespace-pre-wrap"
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            void handleAdd();
          }
        }}
        endAdornment={
          <button
            type="button"
            title={t('newShift.notepad.addNoteTooltip')}
            aria-label={
              saving
                ? t('newShift.notepad.adding')
                : t('newShift.notepad.addNoteAria')
            }
            disabled={disabled || saving || !draft.trim()}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => void handleAdd()}
            className={clsx(
              'inline-flex size-8 shrink-0 items-center justify-center rounded-lg border font-medium transition-colors sm:size-9',
              disabled || saving || !draft.trim()
                ? 'cursor-not-allowed border-border bg-card text-muted-foreground opacity-60'
                : 'cursor-pointer border-primary bg-primarybtn text-white hover:opacity-90'
            )}
          >
            <Icon name="plus" className="icon-wrapper h-4 w-4 text-current" />
          </button>
        }
      />
      <p className="text-xs text-muted-foreground -mt-2">
        {t('newShift.notepad.helpText')}
      </p>
      {entries.length > 0 && (
        <div className="flex max-h-48 flex-col gap-2 overflow-y-auto border-t border-border pt-3">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="text-sm leading-relaxed text-foreground"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs text-muted-foreground">
                  {formatDateTime12Hour(entry.createdAt)}
                  {entry.authorName ? ` — ${entry.authorName}` : ''}:{' '}
                </span>
                {!disabled && editingId !== entry.id && (
                  <Button
                    type="button"
                    variant="none"
                    className="min-w-0 rounded-md p-1.5! hover:bg-muted"
                    icon={
                      <Icon
                        name="edit"
                        className="icon-wrapper h-3.5 w-3.5 text-primary"
                      />
                    }
                    aria-label={t('newShift.notepad.editNoteAria')}
                    onClick={() => startEdit(entry)}
                  />
                )}
              </div>
              {editingId === entry.id ? (
                <div className="mt-1 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <VoiceTextField
                    id={`shift-notepad-edit-${entry.id}`}
                    multiline={false}
                    placeholder={t('newShift.notepad.placeholder')}
                    value={editingDraft}
                    onChange={setEditingDraft}
                    parentClassName="w-full flex-1"
                    fieldClassName="inputRG h-9! min-h-9! py-2! text-sm! rounded-lg!"
                  />
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="filled"
                      title={
                        saving
                          ? t('newShift.evidence.saving')
                          : t('shared.save')
                      }
                      isLoading={saving}
                      isDisabled={saving || !editingDraft.trim()}
                      onClick={() => void handleUpdate()}
                      className="min-w-[72px] rounded-lg! py-2!"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      title={t('common:buttons.cancel')}
                      isDisabled={saving}
                      onClick={cancelEdit}
                      className="min-w-[72px] rounded-lg! py-2!"
                    />
                  </div>
                </div>
              ) : (
                <p>{entry.content}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
