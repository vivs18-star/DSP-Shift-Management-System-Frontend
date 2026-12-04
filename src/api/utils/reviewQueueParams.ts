import {
  REVIEW_QUEUE_STATUSES,
  type ListReviewQueueParams,
  type ReviewQueueStatus
} from '@api/types/reviewQueue.dto';

export const REVIEW_QUEUE_DEFAULT_PAGE_SIZE = 10;
export const REVIEW_QUEUE_MAX_PAGE_SIZE = 100;

/** Raw UI filter state; `all` / empty values mean "no filter". */
export type ReviewQueueFilterState = {
  page?: number;
  limit?: number;
  status?: string | null;
  itemType?: string | null;
  assigneeId?: string | null;
  search?: string | null;
  dateFrom?: string | null;
  dateTo?: string | null;
};

const ALL = 'all';

const clean = (value: string | null | undefined): string | undefined => {
  const trimmed = value?.trim();
  if (!trimmed || trimmed === ALL) return undefined;
  return trimmed;
};

const toPositiveInt = (value: number | undefined, fallback: number) =>
  Number.isFinite(value) && (value as number) >= 1
    ? Math.floor(value as number)
    : fallback;

const isStatus = (value: string): value is ReviewQueueStatus =>
  (REVIEW_QUEUE_STATUSES as readonly string[]).includes(value);

/** Builds the `GET /review-queue` query string, dropping empty filters. */
export const toReviewQueueListParams = (
  filters: ReviewQueueFilterState
): ListReviewQueueParams => {
  const params: ListReviewQueueParams = {
    page: toPositiveInt(filters.page, 1),
    limit: Math.min(
      toPositiveInt(filters.limit, REVIEW_QUEUE_DEFAULT_PAGE_SIZE),
      REVIEW_QUEUE_MAX_PAGE_SIZE
    )
  };

  const status = clean(filters.status)?.toUpperCase();
  if (status && isStatus(status)) params.status = status;

  const itemType = clean(filters.itemType);
  if (itemType) params.itemType = itemType;

  const assigneeId = clean(filters.assigneeId);
  if (assigneeId) params.assigneeId = assigneeId;

  const search = clean(filters.search);
  if (search) params.search = search;

  let dateFrom = clean(filters.dateFrom);
  let dateTo = clean(filters.dateTo);
  // Swap a reversed range rather than sending one the API would reject.
  if (dateFrom && dateTo && dateFrom > dateTo) {
    [dateFrom, dateTo] = [dateTo, dateFrom];
  }
  if (dateFrom) params.dateFrom = dateFrom;
  if (dateTo) params.dateTo = dateTo;

  return params;
};
