import { useState, type ReactNode } from 'react';

import { useReviewDocumentValidationFinding } from '@api/documentValidation';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import clsx from 'clsx';

import { showToast } from '@/helper';

import {
  DECISION_OPTIONS,
  REVIEW_NOTES_MAX_LENGTH,
  VERDICT_LABELS,
  buildReviewPayload,
  findingSourceLabel
} from '../lib/findings';

import type {
  DocumentValidationFindingDTO,
  DocumentValidationReviewDecision
} from '@api/types/documentValidation.dto';

interface ReviewFindingModalProps {
  finding: DocumentValidationFindingDTO | null;
  onClose: () => void;
}

const DetailRow = ({
  label,
  value
}: {
  label: string;
  value: ReactNode;
}) => (
  <div className="min-w-0">
    <dt className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
      {label}
    </dt>
    <dd className="mt-1 break-words text-sm text-foreground">{value}</dd>
  </div>
);

export const ReviewFindingModal = ({
  finding,
  onClose
}: ReviewFindingModalProps) => {
  const [decision, setDecision] =
    useState<DocumentValidationReviewDecision | null>(null);
  const [notes, setNotes] = useState('');
  const review = useReviewDocumentValidationFinding();

  if (!finding) return null;

  const handleSubmit = () => {
    if (!decision) return;
    review.mutate(
      { id: finding.id, data: buildReviewPayload(decision, notes) },
      {
        onSuccess: (res) => {
          if (!res?.message) showToast('Finding reviewed', 'SUCCESS');
          onClose();
        }
      }
    );
  };

  return (
    <Modal
      isOpen={Boolean(finding)}
      onClose={onClose}
      title="Review document finding"
      width="md"
      footer={
        <div className="flex w-full justify-end gap-3">
          <Button
            variant="outline"
            title="Cancel"
            onClick={onClose}
            isDisabled={review.isPending}
          />
          <Button
            variant="filled"
            title="Save decision"
            onClick={handleSubmit}
            isDisabled={!decision}
            isLoading={review.isPending}
          />
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <dl className="grid gap-4 sm:grid-cols-2">
          <DetailRow label="Document" value={finding.originalFilename} />
          <DetailRow label="Source" value={findingSourceLabel(finding)} />
          <DetailRow label="Uploaded as" value={finding.category} />
          <DetailRow
            label="Suggested category"
            value={finding.suggestedCategory ?? '—'}
          />
          <DetailRow
            label="Bot verdict"
            value={`${VERDICT_LABELS[finding.botVerdict] ?? finding.botVerdict} — ${finding.botReason}`}
          />
          <DetailRow
            label="AI verdict"
            value={
              finding.aiVerdict
                ? `${VERDICT_LABELS[finding.aiVerdict] ?? finding.aiVerdict}${
                    finding.aiReason ? ` — ${finding.aiReason}` : ''
                  }`
                : 'Not checked'
            }
          />
        </dl>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium text-muted-foreground">
            Decision <span className="text-red-500">*</span>
          </legend>
          {DECISION_OPTIONS.map((option) => (
            <label
              key={option.value}
              className={clsx(
                'flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 transition-colors',
                decision === option.value
                  ? 'border-primary bg-primary/5'
                  : 'border-border hover:border-primary/50'
              )}
            >
              <input
                type="radio"
                name="document-review-decision"
                value={option.value}
                checked={decision === option.value}
                onChange={() => setDecision(option.value)}
                className="mt-1"
              />
              <span>
                <span className="block text-sm font-semibold text-foreground">
                  {option.label}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {option.description}
                </span>
              </span>
            </label>
          ))}
        </fieldset>

        <div>
          <label
            htmlFor="document-review-notes"
            className="mb-2 block text-sm font-medium text-muted-foreground"
          >
            Notes (optional)
          </label>
          <textarea
            id="document-review-notes"
            rows={3}
            maxLength={REVIEW_NOTES_MAX_LENGTH}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Why did you make this decision?"
            className="w-full rounded-14px border border-solid border-border bg-input-background px-4 py-3 text-base text-foreground placeholder:text-muted-foreground focus:outline-1 focus:outline-primary"
          />
          <p className="mt-1 text-right text-xs text-muted-foreground">
            {notes.length}/{REVIEW_NOTES_MAX_LENGTH}
          </p>
        </div>
      </div>
    </Modal>
  );
};

export default ReviewFindingModal;
