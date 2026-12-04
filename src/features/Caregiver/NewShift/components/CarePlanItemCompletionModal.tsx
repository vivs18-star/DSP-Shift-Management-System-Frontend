import { useCallback, useEffect, useState } from 'react';

import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { buildSavedCommentAiFlags } from '../carePlanAiAssist';

import VoiceTextField from './VoiceTextField';

import type { CarePlanCompletionStatus } from '../useShiftCarePlanAiAssist';
import type {
  CarePlanAiSuggestionStatus,
  ShiftCarePlanItemDTO,
  ShiftCarePlanItemStatus
} from '@api/types/shiftCarePlan.dto';

type AiAssistHandlers = {
  onGenerate: (
    itemId: string,
    draftComment?: string,
    draftStatus?: CarePlanCompletionStatus
  ) => void;
  onAccept: (
    itemId: string,
    suggestion: string,
    draftStatus?: CarePlanCompletionStatus
  ) => void;
  onReject: (itemId: string) => void;
  onCommentEdited: (itemId: string, comment: string) => void;
  getDisplayStatus: (
    item: ShiftCarePlanItemDTO,
    draftComment: string
  ) => CarePlanAiSuggestionStatus;
  getPendingSuggestion: (itemId: string) => string | null;
  clearPendingSuggestion: (itemId: string) => void;
  statusTags: Record<
    'accepted' | 'rejected' | 'edited' | 'unresolved',
    { label: string; bg: string; text: string }
  >;
  isGeneratingItem: (itemId: string) => boolean;
};

type Props = {
  isOpen: boolean;
  item: ShiftCarePlanItemDTO;
  status: ShiftCarePlanItemStatus;
  /** Display label for the chosen status (e.g. custom category status). */
  statusLabel?: string;
  disabled?: boolean;
  aiAssist?: AiAssistHandlers;
  commentHelpText?: string;
  timeHelpText?: string;
  onClose: () => void;
  onSave: (patch: {
    status: ShiftCarePlanItemStatus;
    comment?: string;
    completedAt?: string | null;
    aiFlags?: ShiftCarePlanItemDTO['aiFlags'];
  }) => void | Promise<void>;
};

function toTimeInputValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

function applyTimeToIso(
  baseIso: string | null | undefined,
  timeValue: string
): string {
  const [hours, minutes] = timeValue.split(':').map(Number);
  const base = baseIso ? new Date(baseIso) : new Date();
  if (Number.isNaN(base.getTime())) {
    const fallback = new Date();
    fallback.setHours(hours || 0, minutes || 0, 0, 0);
    return fallback.toISOString();
  }
  base.setHours(hours || 0, minutes || 0, 0, 0);
  return base.toISOString();
}

function nowTimeValue(): string {
  return toTimeInputValue(new Date().toISOString());
}

function AiStatusTag({
  status,
  statusTags
}: {
  status: CarePlanAiSuggestionStatus;
  statusTags: AiAssistHandlers['statusTags'];
}) {
  if (status === 'idle' || status === 'generating' || status === 'error') {
    return null;
  }
  const config = statusTags[status];
  if (!config) return null;
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-full px-2 py-0.5 text-10px font-semibold uppercase tracking-wide',
        config.bg,
        config.text
      )}
    >
      {config.label}
    </span>
  );
}

export function needsCarePlanCompletionModal(
  status: ShiftCarePlanItemStatus,
  item: Pick<ShiftCarePlanItemDTO, 'commentRequired' | 'timeRequired'>
): boolean {
  if (status === 'PENDING') return false;
  // Skipped needs no documentation (unchecked items are skipped at clock-out).
  if (status === 'SKIPPED') return false;
  // Custom statuses (and Completed) open when note/time is required.
  return Boolean(item.commentRequired) || Boolean(item.timeRequired);
}

export function CarePlanItemCompletionModal({
  isOpen,
  item,
  status,
  statusLabel,
  disabled,
  aiAssist,
  commentHelpText,
  timeHelpText,
  onClose,
  onSave
}: Props) {
  const { t } = useTranslation(['dsp', 'common']);
  const isSkipped = status === 'SKIPPED';
  const isCompleted = status === 'COMPLETED';
  // Skipped items need no documentation: the skip reason is optional.
  const noteRequired = !isSkipped && Boolean(item.commentRequired);
  // Skipped always stamps current time (read-only); completed uses category/item flags.
  const timeRequired = isSkipped ? true : Boolean(item.timeRequired);
  const timeLocked = isSkipped;
  const noteLabel =
    commentHelpText?.trim() || t('newShift.carePlan.completionComment');
  const timeLabel =
    timeHelpText?.trim() || t('newShift.carePlan.completionTime');

  const [comment, setComment] = useState('');
  const [timeValue, setTimeValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setComment(item.comment ?? '');
    // Skipped: always stamp "now" and lock the field. Completed: keep existing or now if required.
    setTimeValue(
      timeLocked
        ? nowTimeValue()
        : toTimeInputValue(item.completedAt) ||
            (timeRequired ? nowTimeValue() : '')
    );
    setError(null);
    setSaving(false);
  }, [
    isOpen,
    item.id,
    item.comment,
    item.completedAt,
    timeRequired,
    timeLocked
  ]);

  const sessionSuggestion = aiAssist?.getPendingSuggestion(item.id) ?? null;
  const displayStatus =
    aiAssist?.getDisplayStatus(item, comment) ?? ('idle' as const);
  const isItemGenerating = aiAssist?.isGeneratingItem(item.id) ?? false;
  const showAiActions =
    Boolean(sessionSuggestion) &&
    displayStatus !== 'accepted' &&
    displayStatus !== 'rejected' &&
    displayStatus !== 'edited' &&
    displayStatus !== 'unresolved' &&
    displayStatus !== 'generating';

  useEffect(() => {
    if (!isOpen || !sessionSuggestion) return;
    setComment(sessionSuggestion);
  }, [isOpen, sessionSuggestion]);

  const handleCommentChange = useCallback(
    (value: string) => {
      setComment(value);
      setError(null);
      aiAssist?.onCommentEdited(item.id, value);
    },
    [aiAssist, item.id]
  );

  const handleSave = async () => {
    const trimmed = comment.trim();
    if (noteRequired && !trimmed) {
      setError(
        status === 'SKIPPED'
          ? t('newShift.carePlan.skipCommentRequired', {
              defaultValue: 'A skip reason is required.'
            })
          : t('newShift.carePlan.completionCommentRequired')
      );
      return;
    }
    if (timeRequired && !timeValue) {
      setError(t('newShift.carePlan.completionTimeRequired'));
      return;
    }

    setSaving(true);
    try {
      const aiFlags = trimmed
        ? buildSavedCommentAiFlags(trimmed, item.aiFlags)
        : undefined;
      // Skipped always persists the locked "now" stamp (never editable).
      const completedAtForSave = timeLocked
        ? applyTimeToIso(new Date().toISOString(), timeValue || nowTimeValue())
        : timeRequired || timeValue
          ? timeValue
            ? applyTimeToIso(item.completedAt, timeValue)
            : null
          : undefined;
      await onSave({
        status,
        comment: trimmed || undefined,
        ...(completedAtForSave !== undefined
          ? { completedAt: completedAtForSave }
          : {}),
        ...(aiFlags ? { aiFlags } : {})
      });
      aiAssist?.clearPendingSuggestion(item.id);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const title = isSkipped
    ? t('newShift.carePlan.completionModalTitleSkipped', {
        label: item.label
      })
    : isCompleted
      ? t('newShift.carePlan.completionModalTitleCompleted', {
          label: item.label
        })
      : t('newShift.carePlan.completionModalTitleStatus', {
          status: statusLabel?.trim() || status,
          label: item.label,
          defaultValue: '{{status}} — {{label}}'
        });

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      width="sm"
      title={title}
      parentClassName="z-[70]"
      footer={
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            title={t('common:buttons.cancel')}
            isDisabled={saving}
            onClick={onClose}
          />
          <Button
            type="button"
            variant="filled"
            title={
              saving
                ? t('newShift.carePlan.savingCompletion')
                : t('newShift.carePlan.saveCompletion')
            }
            isDisabled={disabled || saving || isItemGenerating}
            isLoading={saving}
            onClick={() => void handleSave()}
          />
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-xs text-muted-foreground">
          {isSkipped
            ? t('newShift.carePlan.skipModalHint', {
                defaultValue:
                  'A skip reason is optional. Time is set to now and cannot be changed.'
              })
            : t('newShift.carePlan.completionModalHint')}
        </p>

        {timeRequired || timeValue ? (
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-muted-foreground">
              {timeLabel}
              {timeRequired && !timeLocked ? (
                <span className="text-red"> *</span>
              ) : null}
            </label>
            <input
              type="time"
              className={clsx(
                'w-full max-w-[180px] rounded-lg border border-border bg-input-background px-3 py-2 text-sm text-foreground',
                timeLocked && 'cursor-not-allowed opacity-80'
              )}
              value={timeValue}
              readOnly={timeLocked}
              disabled={disabled || saving || timeLocked}
              onChange={(e) => {
                if (timeLocked) return;
                setTimeValue(e.target.value);
                setError(null);
              }}
            />
            {timeLocked ? (
              <p className="text-[11px] text-muted-foreground">
                {t('newShift.carePlan.skipTimeLockedHint', {
                  defaultValue: 'Skip time is set to now and cannot be changed.'
                })}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {isSkipped
                ? t('newShift.carePlan.skipComment', {
                    defaultValue: 'Skip reason'
                  })
                : noteLabel}
              {noteRequired ? (
                <span className="text-red"> *</span>
              ) : (
                <span className="font-normal">
                  {' '}
                  ({t('newShift.optional', { defaultValue: 'optional' })})
                </span>
              )}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {aiAssist ? (
                <>
                  <AiStatusTag
                    status={displayStatus}
                    statusTags={aiAssist.statusTags}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    title={
                      isItemGenerating
                        ? t('newShift.carePlan.generating')
                        : t('newShift.carePlan.generateAiAssist')
                    }
                    isLoading={isItemGenerating}
                    isDisabled={disabled || saving || isItemGenerating}
                    onClick={() =>
                      aiAssist.onGenerate(item.id, comment, status)
                    }
                    className="py-1.5! px-3! text-xs! font-medium min-w-[140px]"
                  />
                </>
              ) : null}
            </div>
          </div>

          <VoiceTextField
            id={`checklist-completion-comment-${item.id}`}
            fieldClassName="w-full min-h-[96px] rounded-lg border border-border bg-input-background px-3 py-2 text-sm text-foreground"
            placeholder={
              isSkipped
                ? t('newShift.carePlan.skipCommentPlaceholder', {
                    defaultValue: 'Add a reason for skipping…'
                  })
                : t('newShift.carePlan.completionCommentPlaceholder')
            }
            value={comment}
            isDisabled={disabled || saving || isItemGenerating}
            onChange={handleCommentChange}
            rows={4}
          />

          {showAiActions ? (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="filled"
                title={t('newShift.carePlan.accept')}
                isDisabled={disabled || saving}
                onClick={() => aiAssist?.onAccept(item.id, comment, status)}
                className="py-1.5! px-4! text-xs! font-semibold"
              />
              <Button
                type="button"
                variant="danger"
                title={t('newShift.carePlan.reject')}
                isDisabled={disabled || saving}
                onClick={() => {
                  aiAssist?.onReject(item.id);
                  setComment(item.comment ?? '');
                }}
                className="py-1.5! px-4! text-xs! font-semibold"
              />
            </div>
          ) : null}

          {displayStatus === 'unresolved' ? (
            <p className="text-xs text-amber-700 dark:text-amber-300">
              {t('newShift.carePlan.noAiSuggestion')}
            </p>
          ) : null}

          {displayStatus === 'error' && item.aiFlags?.lastError ? (
            <p className="text-xs text-destructive">{item.aiFlags.lastError}</p>
          ) : null}
        </div>

        {error ? <p className="text-xs text-destructive">{error}</p> : null}
      </div>
    </Modal>
  );
}
