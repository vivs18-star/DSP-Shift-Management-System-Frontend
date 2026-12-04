import React from 'react';

import Button from '@lib/Common/Button';
import { useTranslation } from 'react-i18next';

import { showToast } from '@/helper';

export type AiNoteReviewPanelStatus = 'loading' | 'error' | 'empty' | 'ready';

type AiNoteReviewPanelProps = {
  status: AiNoteReviewPanelStatus;
  /** The suggested rewrite; only used when status is `ready`. */
  suggestion?: string | null;
  /** Replace the note text with the suggestion (client-side only). */
  onApply: (suggestion: string) => void;
  /** Dismiss the panel and keep the note exactly as written. */
  onKeepOriginal: () => void;
  /** Retry the review after an error. */
  onRetry?: () => void;
};

/**
 * "Grammar & Clarity Suggestions" panel for the DSP shift note. Purely
 * advisory: it never saves or submits the note.
 */
const AiNoteReviewPanel: React.FC<AiNoteReviewPanelProps> = ({
  status,
  suggestion,
  onApply,
  onKeepOriginal,
  onRetry
}) => {
  const { t } = useTranslation('dsp');
  const suggestionText = String(suggestion ?? '').trim();

  const handleCopy = async () => {
    if (!suggestionText) return;
    try {
      await navigator.clipboard.writeText(suggestionText);
      showToast(t('newShift.aiNoteReview.copied'), 'SUCCESS');
    } catch {
      showToast(t('newShift.aiNoteReview.copyFailed'), 'ERROR');
    }
  };

  return (
    <section
      aria-label={t('newShift.aiNoteReview.title')}
      aria-busy={status === 'loading'}
      data-testid="ai-note-review-panel"
      className="flex w-full basis-full flex-col gap-3 rounded-xl border border-border bg-muted/30 p-4"
    >
      <h4 className="text-13px font-semibold uppercase tracking-wider text-foreground sm:text-sm">
        {t('newShift.aiNoteReview.title')}
      </h4>

      {status === 'loading' ? (
        <div
          role="status"
          className="flex flex-col gap-2"
          aria-label={t('newShift.aiNoteReview.loading')}
        >
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="block h-4 w-4 animate-spin rounded-full border-[3px] border-border border-b-primary" />
            <span>{t('newShift.aiNoteReview.loading')}</span>
          </div>
          <div className="h-3 w-full animate-pulse rounded bg-muted" />
          <div className="h-3 w-11/12 animate-pulse rounded bg-muted" />
          <div className="h-3 w-3/4 animate-pulse rounded bg-muted" />
        </div>
      ) : null}

      {status === 'error' ? (
        <div className="flex flex-col gap-3">
          <p role="alert" className="text-sm text-red">
            {t('newShift.aiNoteReview.error')}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            {onRetry ? (
              <Button
                type="button"
                variant="outline"
                title={t('newShift.aiNoteReview.retry')}
                onClick={onRetry}
                className="w-full rounded-10px font-medium! sm:w-auto"
              />
            ) : null}
            <Button
              type="button"
              variant="outline"
              title={t('newShift.aiNoteReview.dismiss')}
              onClick={onKeepOriginal}
              className="w-full rounded-10px font-medium! sm:w-auto"
            />
          </div>
        </div>
      ) : null}

      {status === 'empty' || (status === 'ready' && !suggestionText) ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">
            {t('newShift.aiNoteReview.empty')}
          </p>
          <div>
            <Button
              type="button"
              variant="outline"
              title={t('newShift.aiNoteReview.dismiss')}
              onClick={onKeepOriginal}
              className="w-full rounded-10px font-medium! sm:w-auto"
            />
          </div>
        </div>
      ) : null}

      {status === 'ready' && suggestionText ? (
        <div className="flex flex-col gap-3">
          <p
            data-testid="ai-note-review-suggestion"
            className="whitespace-pre-wrap rounded-lg border border-border bg-card p-3 text-sm text-foreground"
          >
            {suggestionText}
          </p>
          <p className="text-xs text-muted-foreground">
            {t('newShift.aiNoteReview.disclaimer')}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Button
              type="button"
              variant="filled"
              title={t('newShift.aiNoteReview.apply')}
              onClick={() => onApply(suggestionText)}
              className="w-full rounded-10px font-medium! sm:w-auto"
            />
            <Button
              type="button"
              variant="outline"
              title={t('newShift.aiNoteReview.keepOriginal')}
              onClick={onKeepOriginal}
              className="w-full rounded-10px font-medium! sm:w-auto"
            />
            <Button
              type="button"
              variant="outline"
              title={t('newShift.aiNoteReview.copy')}
              onClick={() => void handleCopy()}
              className="w-full rounded-10px font-medium! sm:w-auto"
            />
          </div>
        </div>
      ) : null}
    </section>
  );
};

export default AiNoteReviewPanel;
