import { useInfiniteQuery, useQuery } from '@api/index';
import { loadMyChatsBounded } from '@api/utils/myChatsQuery';

import { chatApi, type MyChatsPageResponse } from '@/api/chat';

export type UseMyChatsParams = {
  page?: number;
  limit?: number;
  search?: string;
  archived?: boolean;
};

export const useMyChats = (
  params: UseMyChatsParams = {},
  options?: { enabled?: boolean }
) => {
  const searchKey = params.search?.trim() ?? '';
  const page = params.page ?? 1;
  const limit = params.limit ?? 20;
  const archived = params.archived === true;

  return useQuery<MyChatsPageResponse>({
    queryKey: [
      'my-chats',
      searchKey,
      page,
      limit,
      archived ? 'archived' : 'active'
    ],
    queryFn: async () => {
      // Bounded so the Conversations panel never stays on its skeleton (#1028).
      const result = await loadMyChatsBounded(() =>
        chatApi.getMyChats({
          page,
          limit,
          ...(searchKey ? { search: searchKey } : {}),
          ...(archived ? { archived: true } : {})
        })
      );
      return { data: result };
    },
    staleTime: 30_000,
    retry: false,
    enabled: options?.enabled !== false
  });
};

export function flattenInfiniteChatPages(
  pages: MyChatsPageResponse[] | undefined
) {
  if (!pages?.length) return [];
  return pages.flatMap((page) => page.items ?? []);
}

export function useInfiniteMyChats(options?: {
  enabled?: boolean;
  pageSize?: number;
  archived?: boolean;
}) {
  const pageSize = options?.pageSize ?? 10;
  const archived = options?.archived === true;

  return useInfiniteQuery({
    queryKey: [
      'my-chats',
      'infinite',
      pageSize,
      archived ? 'archived' : 'active'
    ],
    queryFn: async ({ pageParam }) =>
      chatApi.getMyChats({
        page: pageParam,
        limit: pageSize,
        ...(archived ? { archived: true } : {})
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage, _pages, lastPageParam) => {
      const totalPages = lastPage.meta?.totalPages ?? 1;
      return lastPageParam < totalPages ? lastPageParam + 1 : undefined;
    },
    staleTime: 30_000,
    retry: false,
    enabled: options?.enabled !== false
  });
}
