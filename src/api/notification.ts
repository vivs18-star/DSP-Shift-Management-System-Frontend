import { useCallback, useRef, useState } from 'react';

import {
  useQuery as useQueryRQ,
  type UseQueryResult
} from '@tanstack/react-query';

import { getAllNotifications } from '@/db';

import { notificationQueryKeyMap } from './common/notification.query.key';
import { notificationRepository } from './repositories/notification';
import {
  NotificationDTO,
  NotificationIDBSchema
} from './types/notification.dto';
import { withTimeout } from './utils/withTimeout';

import { useQuery } from '.';

export type NotificationEventGroupSummaryDTO = {
  id: string;
  total: number;
  unread: number;
  mostRecentAt: string | null;
};

export const useNotificationEventGroupSummaries = (options?: {
  enabled?: boolean;
}): UseQueryResult<NotificationEventGroupSummaryDTO[]> => {
  return useQueryRQ({
    queryKey: notificationQueryKeyMap.eventGroupSummaries(),
    queryFn: async (): Promise<NotificationEventGroupSummaryDTO[]> => {
      const response = await notificationRepository.getEventGroupSummaries();
      const payload = response.data as unknown as
        | NotificationEventGroupSummaryDTO[]
        | { data?: NotificationEventGroupSummaryDTO[] };
      const rows = Array.isArray(payload) ? payload : (payload?.data ?? []);
      return rows.filter((row) => Number(row.total) > 0);
    },
    enabled: options?.enabled !== false && navigator.onLine,
    staleTime: 30_000
  });
};

const DEFAULT_NOTIFICATIONS_PAGE_SIZE = 20;

function parseUnreadCount(response: unknown): number {
  if (!response || typeof response !== 'object') {
    return 0;
  }

  const root = response as { data?: unknown; count?: unknown };

  if (typeof root.count === 'number') {
    return root.count;
  }

  const inner = root.data;
  if (inner && typeof inner === 'object' && 'count' in inner) {
    const count = (inner as { count?: unknown }).count;
    if (typeof count === 'number') {
      return count;
    }
  }

  return 0;
}

export const useUnreadNotificationCount = (): UseQueryResult<number> => {
  return useQueryRQ({
    queryKey: notificationQueryKeyMap.unreadNotificationCount(),
    queryFn: async (): Promise<number> => {
      const response = await notificationRepository.getUnreadCount();
      return parseUnreadCount(response);
    },
    enabled: navigator.onLine,
    staleTime: 30_000,
    // placeholderData (not initialData): initialData counts as fresh for the
    // whole staleTime, so the count was never fetched on mount and the bell
    // stayed at 0 until some other notification request succeeded.
    placeholderData: 0
  });
};

/**
 * Whether the header bell shows its unread dot. Uses the server count when it
 * loaded; when offline, or when the count request failed (e.g. a gateway error
 * the browser reports as CORS), falls back to the locally synced notifications.
 */
export const resolveHasUnreadNotifications = ({
  online,
  unreadCount,
  unreadCountFailed,
  localNotifications
}: {
  online: boolean;
  unreadCount: number | undefined;
  unreadCountFailed: boolean;
  localNotifications: ReadonlyArray<{ status?: string } | undefined> | undefined;
}): boolean => {
  const localHasUnread = Boolean(
    localNotifications?.some((n) => n?.status === 'UNREAD')
  );
  if (!online || unreadCountFailed) {
    return localHasUnread;
  }
  return (unreadCount ?? 0) > 0;
};

export const useGetNotificationsAfterTime = (
  timestamp: number | null
): UseQueryResult<Partial<NotificationDTO[]>> => {
  return useQuery({
    queryKey: notificationQueryKeyMap.notificationAfterTime(timestamp),
    queryFn: async () => {
      if (timestamp) {
        const response =
          await notificationRepository.getNotificationsAfterTime(timestamp);
        return { data: response.data } as unknown as {
          data: NotificationDTO[];
        };
      } else {
        const response = await notificationRepository.getAllNotifications({
          page: 1,
          limit: DEFAULT_NOTIFICATIONS_PAGE_SIZE
        });
        const payload = response.data as unknown as
          | { data: NotificationDTO[] }
          | NotificationDTO[];
        const items = Array.isArray(payload) ? payload : payload.data;
        return { data: items } as unknown as {
          data: NotificationDTO[];
        };
      }
    },
    enabled: navigator.onLine
  });
};

export const useGetLocalNotifications = (): UseQueryResult<
  Partial<NotificationDTO[]>
> => {
  return useQuery({
    queryKey: notificationQueryKeyMap.getLocalNotifications(),
    queryFn: async () => {
      const response = await getAllNotifications();
      return { data: response } as unknown as { data: NotificationIDBSchema[] };
    }
  });
};

/**
 * Upper bound for one `GET /notification` page load, auth handling included
 * (token read, a queued token refresh and the request itself). Without it a
 * request stuck before axios settles keeps `isLoading` true and the bell
 * dropdown stays on its skeleton rows forever (#1049).
 */
export const NOTIFICATIONS_LIST_TIMEOUT_MS = 20_000;

export type ParsedNotificationsPage = {
  items: NotificationDTO[];
  total: number;
  hasMore: boolean;
};

/**
 * Normalises a `GET /notification` envelope into one list page. Accepts the
 * paginated shape (`{ data: { data, total, page, limit, hasMore } }`), a bare
 * list (`{ data: [...] }`, the `all=true` shape) and a missing / `null`
 * payload, which settles as an empty page instead of throwing.
 */
export function parseNotificationsPage(
  response: unknown
): ParsedNotificationsPage {
  const payload =
    response && typeof response === 'object' && 'data' in response
      ? (response as { data?: unknown }).data
      : undefined;

  if (Array.isArray(payload)) {
    const items = payload as NotificationDTO[];
    return { items, total: items.length, hasMore: false };
  }

  if (!payload || typeof payload !== 'object') {
    return { items: [], total: 0, hasMore: false };
  }

  const page = payload as {
    data?: unknown;
    total?: unknown;
    hasMore?: unknown;
    page?: unknown;
    limit?: unknown;
  };
  const items = Array.isArray(page.data)
    ? (page.data as NotificationDTO[])
    : [];
  const total =
    typeof page.total === 'number' && Number.isFinite(page.total)
      ? page.total
      : items.length;
  const hasMore =
    typeof page.hasMore === 'boolean'
      ? page.hasMore
      : typeof page.page === 'number' && typeof page.limit === 'number'
        ? page.page * page.limit < total
        : false;

  return { items, total, hasMore };
}

interface PaginatedNotificationsState {
  items: NotificationDTO[];
  total: number;
  hasMore: boolean;
  /** True when more exist on the server beyond the optional client maxItems cap. */
  hasMoreBeyondCap: boolean;
  page: number;
  isLoading: boolean;
  isLoadingMore: boolean;
  /** True when the last first-page load failed or timed out. */
  isError: boolean;
  loadMore: () => Promise<void>;
  reset: () => Promise<void>;
}

type UsePaginatedNotificationsOptions = {
  /** Items requested per API page. Defaults to 20. */
  pageSize?: number;
  /** Soft cap for in-panel lists (e.g. popover). Stops load-more once reached. */
  maxItems?: number;
  /** Optional event_type bucket filter for the List page. */
  event?: string | null;
  /** When set (e.g. UNREAD), list is filtered server-side for the All/Unread tab. */
  status?: string | null;
  /** Per-page load time budget. Defaults to {@link NOTIFICATIONS_LIST_TIMEOUT_MS}. */
  timeoutMs?: number;
};

export const usePaginatedNotifications = (
  options: UsePaginatedNotificationsOptions = {}
): PaginatedNotificationsState => {
  const pageSize = options.pageSize ?? DEFAULT_NOTIFICATIONS_PAGE_SIZE;
  const maxItems = options.maxItems;
  const eventFilter = options.event ?? null;
  const statusFilter = options.status ?? null;
  const [items, setItems] = useState<NotificationDTO[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [hasMoreBeyondCap, setHasMoreBeyondCap] = useState(false);
  const [page, setPage] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isError, setIsError] = useState(false);
  const timeoutMs = options.timeoutMs ?? NOTIFICATIONS_LIST_TIMEOUT_MS;
  /** Bumped per first-page load so a stale (slow) response never wins. */
  const resetGenerationRef = useRef(0);

  const fetchPage = useCallback(
    async (pageNum: number) => {
      const response = await withTimeout(
        notificationRepository.getAllNotifications({
          page: pageNum,
          limit: pageSize,
          ...(eventFilter ? { event: eventFilter } : {}),
          ...(statusFilter ? { status: statusFilter } : {})
        }),
        timeoutMs,
        'Loading notifications'
      );
      return parseNotificationsPage(response);
    },
    [pageSize, eventFilter, statusFilter, timeoutMs]
  );

  const applyPage = useCallback(
    (
      pageNum: number,
      append: boolean,
      {
        items: fetchedItems,
        total: fetchedTotal,
        hasMore: fetchedHasMore
      }: ParsedNotificationsPage
    ) => {
      setItems((prev) => {
        const merged = append ? [...prev, ...fetchedItems] : fetchedItems;
        const capped =
          typeof maxItems === 'number' ? merged.slice(0, maxItems) : merged;
        const reachedCap =
          typeof maxItems === 'number' && capped.length >= maxItems;
        const moreExist =
          fetchedHasMore ||
          merged.length > capped.length ||
          fetchedTotal > capped.length;

        // Only true when the soft panel cap stopped further in-panel loading.
        setHasMoreBeyondCap(reachedCap && moreExist);
        setHasMore(
          Boolean(
            fetchedHasMore &&
            (typeof maxItems !== 'number' || capped.length < maxItems)
          )
        );
        return capped;
      });
      setTotal(fetchedTotal);
      setPage(pageNum);
    },
    [maxItems]
  );

  const loadMore = useCallback(async () => {
    if (!hasMore || isLoadingMore) return;
    if (typeof maxItems === 'number' && items.length >= maxItems) return;
    const generation = resetGenerationRef.current;
    setIsLoadingMore(true);
    try {
      const parsed = await fetchPage(page + 1);
      if (generation !== resetGenerationRef.current) return;
      applyPage(page + 1, true, parsed);
    } catch (error) {
      console.error('Failed to load more notifications', error);
    } finally {
      setIsLoadingMore(false);
    }
  }, [
    hasMore,
    isLoadingMore,
    page,
    fetchPage,
    applyPage,
    maxItems,
    items.length
  ]);

  const reset = useCallback(async () => {
    resetGenerationRef.current += 1;
    const generation = resetGenerationRef.current;
    setIsLoading(true);
    setIsError(false);
    try {
      const parsed = await fetchPage(1);
      if (generation !== resetGenerationRef.current) return;
      applyPage(1, false, parsed);
    } catch (error) {
      if (generation !== resetGenerationRef.current) return;
      console.error('Failed to load notifications', error);
      setItems([]);
      setTotal(0);
      setHasMore(false);
      setHasMoreBeyondCap(false);
      setIsError(true);
    } finally {
      if (generation === resetGenerationRef.current) {
        setIsLoading(false);
      }
    }
  }, [fetchPage, applyPage]);

  return {
    items,
    total,
    hasMore,
    hasMoreBeyondCap,
    page,
    isLoading,
    isLoadingMore,
    isError,
    loadMore,
    reset
  };
};
