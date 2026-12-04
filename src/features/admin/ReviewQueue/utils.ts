import type {
  ReviewQueueStatus,
  ReviewQueueUserSummary
} from '@api/types/reviewQueue.dto';

export const reviewerName = (
  user: ReviewQueueUserSummary | null | undefined
): string | null => {
  if (!user) return null;
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ');
  return name || user.email || null;
};

const STATUS_BADGE_CLASSES: Record<ReviewQueueStatus, string> = {
  PENDING:
    'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/40 dark:text-amber-300 dark:border-amber-800',
  IN_REVIEW:
    'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/40 dark:text-blue-300 dark:border-blue-800',
  APPROVED:
    'bg-green-50 text-green-700 border-green-200 dark:bg-green-900/40 dark:text-green-300 dark:border-green-800',
  REJECTED:
    'bg-red-50 text-red-700 border-red-200 dark:bg-red-900/40 dark:text-red-300 dark:border-red-800'
};

export const statusBadgeClass = (status: string): string =>
  STATUS_BADGE_CLASSES[status as ReviewQueueStatus] ??
  'bg-muted text-muted-foreground border-border';

/** `DOCUMENT_VALIDATION` → `Document validation`. */
export const humanizeItemType = (value: string | null | undefined): string => {
  if (!value) return '-';
  const words = value.replace(/[_-]+/g, ' ').trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};
