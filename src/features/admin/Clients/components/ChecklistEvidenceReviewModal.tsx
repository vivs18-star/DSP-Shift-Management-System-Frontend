import { useState } from 'react';

import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import { PdfHighlightViewer } from '@lib/Common/PdfHighlightViewer';
import { useTranslation } from 'react-i18next';

import { buildChecklistEvidenceDocumentLink } from '../utils/clientChecklistSuggestionUtils';

import type {
  CarePlanDocumentAnchor,
  CarePlanDocumentLink
} from '@api/types/carePlanDocumentLink.dto';

type Props = {
  isOpen: boolean;
  itemLabel: string;
  fileId: string;
  filename: string;
  sourceCategory: string;
  evidenceExcerpt: string;
  pdfUrl: string | null;
  /** Link saved for this suggestion, auto-created from the detected section. */
  existingLink: CarePlanDocumentLink | null;
  /** The section the AI evidence was matched to, for reverting manual edits. */
  detectedAnchor: CarePlanDocumentAnchor | null;
  onClose: () => void;
  onSave: (link: CarePlanDocumentLink) => void;
  onRemove: () => void;
};

function hasUsableRect(anchor: CarePlanDocumentAnchor | null): boolean {
  return Boolean(anchor && anchor.rect.width > 0 && anchor.rect.height > 0);
}

export function ChecklistEvidenceReviewModal({
  isOpen,
  itemLabel,
  fileId,
  filename,
  sourceCategory,
  evidenceExcerpt,
  pdfUrl,
  existingLink,
  detectedAnchor,
  onClose,
  onSave,
  onRemove
}: Props) {
  const { t } = useTranslation('clients');
  const [draftAnchor, setDraftAnchor] = useState<CarePlanDocumentAnchor | null>(
    existingLink?.anchor ?? detectedAnchor
  );
  const [adminNotes, setAdminNotes] = useState(existingLink?.adminNotes ?? '');

  const handleSave = () => {
    if (!draftAnchor || !hasUsableRect(draftAnchor)) return;
    onSave(
      buildChecklistEvidenceDocumentLink(
        fileId,
        filename,
        sourceCategory,
        draftAnchor,
        adminNotes
      )
    );
  };

  const isDetectedHighlight =
    detectedAnchor !== null &&
    draftAnchor !== null &&
    detectedAnchor.page === draftAnchor.page &&
    detectedAnchor.rect.x === draftAnchor.rect.x &&
    detectedAnchor.rect.y === draftAnchor.rect.y;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('checklistGenerator.reviewEvidenceTitle')}
      width="xl"
      parentClassName="z-[130]"
      id="checklist-evidence-review-modal"
      contentClassName="max-h-[75vh] overflow-y-auto"
      footer={
        <div className="flex w-full flex-wrap items-center justify-end gap-2">
          {existingLink ? (
            <Button
              type="button"
              variant="outline"
              title={t('checklistGenerator.reviewRemoveLink')}
              onClick={onRemove}
            />
          ) : null}
          {detectedAnchor && !isDetectedHighlight ? (
            <Button
              type="button"
              variant="outline"
              title={t('checklistGenerator.reviewResetHighlight')}
              onClick={() => setDraftAnchor(detectedAnchor)}
            />
          ) : null}
          <Button
            type="button"
            variant="filled"
            title={
              existingLink
                ? t('checklistGenerator.reviewUpdateLink')
                : t('checklistGenerator.reviewSaveLink')
            }
            isDisabled={!hasUsableRect(draftAnchor)}
            onClick={handleSave}
          />
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">
          {t('checklistGenerator.reviewEvidenceIntro')}{' '}
          <span className="font-medium text-foreground">{itemLabel}</span>
        </p>

        <div className="rounded-lg bg-muted p-3">
          <p className="text-xs font-semibold text-foreground">
            {t('checklistGenerator.evidence')}
          </p>
          <p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">
            {evidenceExcerpt}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">{filename}</p>
        </div>

        {!detectedAnchor ? (
          <p className="rounded-lg border border-amber-400 bg-amber-50/50 p-3 text-xs text-amber-800 dark:bg-amber-950/10">
            {t('checklistGenerator.reviewEvidenceNotLocated')}
          </p>
        ) : null}

        <PdfHighlightViewer
          pdfUrl={pdfUrl}
          anchor={draftAnchor}
          mode="edit"
          onAnchorChange={setDraftAnchor}
        />

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-muted-foreground">
            {t('checklistGenerator.reviewNotes')}
          </span>
          <textarea
            className="w-full min-h-[80px] rounded-xl border border-border bg-card px-3 py-2 text-sm"
            value={adminNotes}
            maxLength={500}
            placeholder={t('checklistGenerator.reviewNotesPlaceholder')}
            onChange={(event) => setAdminNotes(event.target.value)}
          />
        </label>
      </div>
    </Modal>
  );
}
