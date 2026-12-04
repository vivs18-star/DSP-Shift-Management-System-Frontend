import {
  DOCUMENT_VALIDATION_FLAGGED_BY,
  DOCUMENT_VALIDATION_REVIEW_DECISION,
  DOCUMENT_VALIDATION_REVIEW_STATUS,
  type DocumentValidationFindingDTO,
  type DocumentValidationFindingsQueryDTO,
  type DocumentValidationReviewDecision,
  type DocumentValidationReviewStatus,
  type DocumentValidationVerdict
} from '@api/types/documentValidation.dto';

export const DOCUMENT_REVIEW_PAGE_SIZE = 20;
export const REVIEW_NOTES_MAX_LENGTH = 2000;

export type FindingStatusFilter = DocumentValidationReviewStatus | 'ALL';

export const STATUS_FILTER_OPTIONS: {
  value: FindingStatusFilter;
  label: string;
}[] = [
  {
    value: DOCUMENT_VALIDATION_REVIEW_STATUS.PENDING_REVIEW,
    label: 'Pending review'
  },
  {
    value: DOCUMENT_VALIDATION_REVIEW_STATUS.CONFIRMED_MISMATCH,
    label: 'Confirmed mismatch'
  },
  { value: DOCUMENT_VALIDATION_REVIEW_STATUS.DISMISSED, label: 'Dismissed' },
  {
    value: DOCUMENT_VALIDATION_REVIEW_STATUS.NOT_REQUIRED,
    label: 'No review needed'
  },
  { value: 'ALL', label: 'All findings' }
];

export const REVIEW_STATUS_LABELS: Record<
  DocumentValidationReviewStatus,
  string
> = {
  PENDING_REVIEW: 'Pending review',
  CONFIRMED_MISMATCH: 'Confirmed mismatch',
  DISMISSED: 'Dismissed',
  NOT_REQUIRED: 'No review needed'
};

export const VERDICT_LABELS: Record<DocumentValidationVerdict, string> = {
  MATCH: 'Match',
  MISMATCH: 'Mismatch',
  UNCERTAIN: 'Uncertain'
};

export const DECISION_OPTIONS: {
  value: DocumentValidationReviewDecision;
  label: string;
  description: string;
}[] = [
  {
    value: DOCUMENT_VALIDATION_REVIEW_DECISION.CONFIRMED_MISMATCH,
    label: 'Confirm mismatch',
    description: 'The file is in the wrong category.'
  },
  {
    value: DOCUMENT_VALIDATION_REVIEW_DECISION.DISMISSED,
    label: 'Dismiss (category is correct)',
    description: 'Override the check: the file is in the right category.'
  }
];

/** Query params for `GET /document-validation/findings`; `ALL` sends no status. */
export const buildFindingsQuery = (
  status: FindingStatusFilter,
  page: number,
  limit: number = DOCUMENT_REVIEW_PAGE_SIZE
): DocumentValidationFindingsQueryDTO => ({
  ...(status === 'ALL' ? {} : { status }),
  page: Math.max(1, Math.floor(page) || 1),
  limit
});

/**
 * Where a finding came from. AI-flagged findings, and any finding the AI has
 * already checked, come from the monthly AI audit; the rest from the weekly bot.
 */
export const findingSourceLabel = (
  finding: Pick<
    DocumentValidationFindingDTO,
    'flaggedBy' | 'aiVerdict' | 'aiCheckedAt'
  >
): string => {
  if (finding.flaggedBy === DOCUMENT_VALIDATION_FLAGGED_BY.AI) {
    return 'Monthly AI audit';
  }
  if (finding.flaggedBy === DOCUMENT_VALIDATION_FLAGGED_BY.BOT) {
    return finding.aiVerdict ? 'Weekly bot (AI checked)' : 'Weekly bot';
  }
  return finding.aiVerdict || finding.aiCheckedAt
    ? 'Weekly bot + AI audit'
    : 'Weekly bot';
};

/** The API only accepts a review on findings awaiting one. */
export const isFindingReviewable = (
  finding: Pick<DocumentValidationFindingDTO, 'reviewStatus'>
): boolean =>
  finding.reviewStatus === DOCUMENT_VALIDATION_REVIEW_STATUS.PENDING_REVIEW;

/** Trimmed notes, omitted when blank (the API stores blank as null). */
export const buildReviewPayload = (
  decision: DocumentValidationReviewDecision,
  notes: string
): { decision: DocumentValidationReviewDecision; notes?: string } => {
  const trimmed = notes.trim().slice(0, REVIEW_NOTES_MAX_LENGTH);
  return trimmed ? { decision, notes: trimmed } : { decision };
};

export const formatConfidence = (value: number | null | undefined): string =>
  typeof value === 'number' && Number.isFinite(value)
    ? `${Math.round(value * 100)}%`
    : '—';

export const formatDateTime = (value: string | null | undefined): string => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
};

export const totalPagesFor = (total: number, limit: number): number =>
  Math.max(1, Math.ceil(Math.max(0, total) / Math.max(1, limit)));
