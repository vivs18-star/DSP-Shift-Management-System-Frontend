/**
 * Human Review Queue contract (`/review-queue`, Altis-Software/UnityDspAPI#283).
 * Field names follow the backend camelCase response envelope used across the API.
 */

export const REVIEW_QUEUE_STATUS = {
  PENDING: 'PENDING',
  IN_REVIEW: 'IN_REVIEW',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED'
} as const;

export type ReviewQueueStatus =
  (typeof REVIEW_QUEUE_STATUS)[keyof typeof REVIEW_QUEUE_STATUS];

export const REVIEW_QUEUE_STATUSES: readonly ReviewQueueStatus[] = [
  REVIEW_QUEUE_STATUS.PENDING,
  REVIEW_QUEUE_STATUS.IN_REVIEW,
  REVIEW_QUEUE_STATUS.APPROVED,
  REVIEW_QUEUE_STATUS.REJECTED
];

/** Approved and rejected items are final; no further reviewer action applies. */
export const isReviewQueueItemFinal = (
  status: ReviewQueueStatus | string | null | undefined
): boolean =>
  status === REVIEW_QUEUE_STATUS.APPROVED ||
  status === REVIEW_QUEUE_STATUS.REJECTED;

export type ReviewQueueUserSummary = {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  role?: string | null;
};

export type ReviewQueueItem = {
  id: string;
  itemType: string;
  title: string | null;
  summary: string | null;
  status: ReviewQueueStatus;
  priority?: string | null;
  sourceId?: string | null;
  assignee: ReviewQueueUserSummary | null;
  submittedBy?: ReviewQueueUserSummary | null;
  createdAt: string;
  updatedAt?: string | null;
};

export type ReviewQueueDecisionType = 'APPROVED' | 'REJECTED' | 'ASSIGNED';

export type ReviewQueueDecision = {
  id: string;
  decision: ReviewQueueDecisionType;
  decisionNotes: string | null;
  decidedBy: ReviewQueueUserSummary | null;
  assignee?: ReviewQueueUserSummary | null;
  createdAt: string;
};

export type ReviewQueueItemDetail = ReviewQueueItem & {
  payload: Record<string, unknown> | null;
  decisionNotes?: string | null;
  decidedAt?: string | null;
  decidedBy?: ReviewQueueUserSummary | null;
  history?: ReviewQueueDecision[];
};

export type ReviewQueueListResponse = {
  items: ReviewQueueItem[];
  total: number;
  page: number;
  limit: number;
};

export type ListReviewQueueParams = {
  page?: number;
  limit?: number;
  status?: ReviewQueueStatus;
  itemType?: string;
  assigneeId?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
};

export type ReviewDecisionPayload = {
  decisionNotes?: string;
};

export type AssignReviewQueueItemPayload = {
  assigneeUserId: string;
  decisionNotes?: string;
};
