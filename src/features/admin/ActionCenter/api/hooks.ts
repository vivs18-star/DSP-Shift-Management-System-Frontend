import { useMutation, useQuery, useInfiniteQuery } from '@api/index';
import {
  useQueryClient,
  type InfiniteData,
  type UseInfiniteQueryResult
} from '@tanstack/react-query';

import { actionItemQueryKeyMap, ACTION_ITEM_KEY_NAME } from './query-keys';
import { actionItemRepository } from './repository';

import type {
  ActionItem,
  ListActionItemsFilters,
  PaginatedActionItems
} from './types';

const DEFAULT_ACTION_ITEMS_PAGE_SIZE = 10;

export function normalizePaginatedActionItems(
  response: unknown
): PaginatedActionItems {
  if (!response || typeof response !== 'object') {
    return { rows: [], total: 0, hasMore: false };
  }

  const payload = response as PaginatedActionItems & {
    data?: PaginatedActionItems;
  };

  if (Array.isArray(payload.rows)) {
    return {
      rows: payload.rows,
      total: payload.total ?? payload.rows.length,
      hasMore: payload.hasMore ?? false,
      page: payload.page,
      limit: payload.limit
    };
  }

  if (payload.data && Array.isArray(payload.data.rows)) {
    return {
      rows: payload.data.rows,
      total: payload.data.total ?? payload.data.rows.length,
      hasMore: payload.data.hasMore ?? false,
      page: payload.data.page,
      limit: payload.data.limit
    };
  }

  return { rows: [], total: 0, hasMore: false };
}

export function useActionItems(
  filters: ListActionItemsFilters = {},
  options?: {
    enabled?: boolean;
    /** Keep prior rows visible while filter/page queries refetch (avoids full-page loading flashes). */
    keepPreviousData?: boolean;
  }
) {
  return useQuery<PaginatedActionItems>({
    queryKey: actionItemQueryKeyMap.list(filters),
    queryFn: () => actionItemRepository.list(filters),
    staleTime: 30_000,
    retry: false,
    enabled: options?.enabled !== false,
    ...(options?.keepPreviousData
      ? { placeholderData: (prev: PaginatedActionItems | undefined) => prev }
      : {})
  });
}

export function useAlertGroupSummary(
  filters: ListActionItemsFilters | null,
  options?: { enabled?: boolean }
) {
  return useQuery<PaginatedActionItems>({
    queryKey: actionItemQueryKeyMap.alertGroupSummary(filters ?? {}),
    queryFn: () =>
      actionItemRepository.list({
        ...(filters ?? {}),
        type: 'ALERT',
        all: true
      }),
    staleTime: 60_000,
    retry: false,
    enabled: Boolean(filters) && options?.enabled !== false,
    placeholderData: (prev) => prev
  });
}

export function useActionItem(
  id: string | null | undefined,
  options?: { enabled?: boolean }
) {
  return useQuery<ActionItem>({
    queryKey: actionItemQueryKeyMap.detail(id ?? ''),
    queryFn: () => actionItemRepository.getById(id as string),
    staleTime: 30_000,
    retry: false,
    enabled: Boolean(id) && options?.enabled !== false
  });
}

export function useInfiniteActionItems(
  baseFilters: Omit<ListActionItemsFilters, 'page' | 'limit'> = {},
  options?: { enabled?: boolean; pageSize?: number }
): UseInfiniteQueryResult<InfiniteData<PaginatedActionItems, number>, Error> {
  const pageSize = options?.pageSize ?? DEFAULT_ACTION_ITEMS_PAGE_SIZE;

  return useInfiniteQuery({
    queryKey: [
      ...actionItemQueryKeyMap.list(),
      'infinite',
      baseFilters,
      pageSize
    ],
    queryFn: async ({ pageParam }): Promise<PaginatedActionItems> => {
      const page = typeof pageParam === 'number' ? pageParam : 1;
      const response = await actionItemRepository.list({
        ...baseFilters,
        page,
        limit: pageSize,
        sortColumn: 'createdAt',
        sortOrder: 'desc'
      });
      return normalizePaginatedActionItems(response);
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage, _pages, lastPageParam) => {
      if (!lastPage.hasMore) return undefined;
      return typeof lastPageParam === 'number' ? lastPageParam + 1 : undefined;
    },
    staleTime: 30_000,
    retry: false,
    enabled: options?.enabled !== false
  }) as UseInfiniteQueryResult<
    InfiniteData<PaginatedActionItems, number>,
    Error
  >;
}

function invalidateActionItemQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  id?: string
) {
  queryClient.invalidateQueries({
    queryKey: [ACTION_ITEM_KEY_NAME.LIST]
  });
  queryClient.invalidateQueries({
    queryKey: [ACTION_ITEM_KEY_NAME.ALERT_GROUP_SUMMARY]
  });
  if (id) {
    queryClient.invalidateQueries({
      queryKey: actionItemQueryKeyMap.detail(id)
    });
    return;
  }
  queryClient.invalidateQueries({
    queryKey: [ACTION_ITEM_KEY_NAME.DETAIL]
  });
}

export function flattenInfiniteActionItems(
  pages: PaginatedActionItems[] | undefined
): ActionItem[] {
  if (!pages?.length) return [];
  return pages.flatMap((page) => page.rows ?? []);
}

export function useAcknowledgeActionItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => actionItemRepository.acknowledge(id),
    onSuccess: (_data, id) => {
      invalidateActionItemQueries(queryClient, id);
    }
  });
}

export function useCompleteActionItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => actionItemRepository.complete(id),
    onSuccess: (_data, id) => {
      invalidateActionItemQueries(queryClient, id);
    }
  });
}

export function useStartCarePlanRenewal() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => actionItemRepository.startCarePlanRenewal(id),
    onSuccess: (_data, id) => {
      invalidateActionItemQueries(queryClient, id);
    }
  });
}

// ── DSP Task Lifecycle Hooks ─────────────────────────────────────

export function useStartTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => actionItemRepository.startTask(id),
    onSuccess: (_data, id) => {
      invalidateActionItemQueries(queryClient, id);
    }
  });
}

export function useCompleteTaskWithNotes() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string }) =>
      actionItemRepository.completeTask(id, notes),
    onSuccess: (_data, variables) => {
      invalidateActionItemQueries(queryClient, variables.id);
    }
  });
}

export function useVerifyTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      decision,
      rejectionReason,
      notes
    }: {
      id: string;
      decision: 'APPROVED' | 'REJECTED';
      rejectionReason?: string;
      notes?: string;
    }) => actionItemRepository.verifyTask(id, decision, rejectionReason, notes),
    onSuccess: (_data, variables) => {
      invalidateActionItemQueries(queryClient, variables.id);
    }
  });
}

export function useReopenTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => actionItemRepository.reopenTask(id),
    onSuccess: (_data, id) => {
      invalidateActionItemQueries(queryClient, id);
    }
  });
}

export function useGetTaskStatusHistory(id: string) {
  return useQuery({
    queryKey: ['taskStatusHistory', id],
    queryFn: () => actionItemRepository.getStatusHistory(id),
    enabled: !!id
  });
}
