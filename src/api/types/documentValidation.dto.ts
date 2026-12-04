/**
 * Document category validation (weekly bot + monthly AI audit).
 * Mirrors UnityDspAPI `src/modules/document-validation` (types, DTOs, entities).
 */

export const DOCUMENT_VALIDATION_VERDICT = {
  MATCH: 'MATCH',
  MISMATCH: 'MISMATCH',
  UNCERTAIN: 'UNCERTAIN'
} as const;

export type DocumentValidationVerdict =
  (typeof DOCUMENT_VALIDATION_VERDICT)[keyof typeof DOCUMENT_VALIDATION_VERDICT];

export const DOCUMENT_VALIDATION_REVIEW_STATUS = {
  NOT_REQUIRED: 'NOT_REQUIRED',
  PENDING_REVIEW: 'PENDING_REVIEW',
  CONFIRMED_MISMATCH: 'CONFIRMED_MISMATCH',
  DISMISSED: 'DISMISSED'
} as const;

export type DocumentValidationReviewStatus =
  (typeof DOCUMENT_VALIDATION_REVIEW_STATUS)[keyof typeof DOCUMENT_VALIDATION_REVIEW_STATUS];

export const DOCUMENT_VALIDATION_FLAGGED_BY = {
  BOT: 'BOT',
  AI: 'AI'
} as const;

export type DocumentValidationFlaggedBy =
  (typeof DOCUMENT_VALIDATION_FLAGGED_BY)[keyof typeof DOCUMENT_VALIDATION_FLAGGED_BY];

/** Decisions a reviewer can record on a pending finding. */
export const DOCUMENT_VALIDATION_REVIEW_DECISION = {
  CONFIRMED_MISMATCH: 'CONFIRMED_MISMATCH',
  DISMISSED: 'DISMISSED'
} as const;

export type DocumentValidationReviewDecision =
  (typeof DOCUMENT_VALIDATION_REVIEW_DECISION)[keyof typeof DOCUMENT_VALIDATION_REVIEW_DECISION];

export interface DocumentValidationFindingDTO {
  id: string;
  orgId: string;
  runId: string;
  fileId: string;
  /** Category the file was uploaded as when the bot checked it. */
  category: string;
  originalFilename: string;
  mimeType: string | null;
  fileTags: string[];
  botVerdict: DocumentValidationVerdict;
  botConfidence: number;
  botReason: string;
  suggestedCategory: string | null;
  aiVerdict: DocumentValidationVerdict | null;
  aiReason: string | null;
  aiError: string | null;
  aiRunId: string | null;
  aiCheckedAt: string | null;
  reviewStatus: DocumentValidationReviewStatus;
  /** Which check sent this finding to human review. */
  flaggedBy: DocumentValidationFlaggedBy | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentValidationFindingsQueryDTO {
  status?: DocumentValidationReviewStatus;
  runId?: string;
  page?: number;
  /** 1–100 (API default 20). */
  limit?: number;
}

export interface DocumentValidationFindingsPageDTO {
  rows: DocumentValidationFindingDTO[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface ReviewDocumentValidationFindingDTO {
  decision: DocumentValidationReviewDecision;
  /** Up to 2000 characters. */
  notes?: string;
}
