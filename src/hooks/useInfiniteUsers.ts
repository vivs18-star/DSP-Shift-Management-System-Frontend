import { LIMIT_COUNT } from '@constant/index';
import { useInfiniteQuery } from '@tanstack/react-query';

import { userQueryKeyMap } from '@/api/common/user.queryKey';
import { userRepository } from '@/api/repositories/user';
import { PaginatedData, ResponseData } from '@/api/types';
import { UserDTO } from '@/api/types/user.dto';

interface UseInfiniteUsersParams {
  search?: string;
  status?: string;
  excludeSelf?: boolean;
  limit?: number;
  enabled?: boolean;
}

interface UserListResponse {
  rows: UserDTO[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export const useInfiniteUsers = (params: UseInfiniteUsersParams = {}) => {
  const {
    search = '',
    excludeSelf = true,
    limit = LIMIT_COUNT.USERS_LIST_ON_CHAT,
    enabled = true
  } = params;

  return useInfiniteQuery({
    queryKey: userQueryKeyMap.userList({
      search,
      excludeSelf,
      limit
    }),
    queryFn: async ({ pageParam = 1 }) => {
      const response = await userRepository.getUserChatList<UserListResponse>({
        page: pageParam,
        limit,
        ...(search && { search })
      });

      const envelope = response as ResponseData<PaginatedData<UserDTO>>;
      const page = envelope?.data;

      if (!page || !Array.isArray(page.rows)) {
        return {
          rows: [],
          total: 0,
          currentPage: 1,
          pageSize: limit,
          hasNext: false,
          hasPrev: false
        };
      }

      const currentPage = Number(page.page ?? page.currentPage) || 1;
      const pageSize = Number(page.limit ?? page.pageSize) || limit;
      const total = Number(page.total) || page.rows.length;
      const hasNext =
        typeof page.hasMore === 'boolean'
          ? page.hasMore
          : currentPage * pageSize < total;

      return {
        rows: page.rows,
        total,
        currentPage,
        pageSize,
        hasNext,
        hasPrev: currentPage > 1
      };
    },
    getNextPageParam: (lastPage) => {
      if (lastPage.hasNext) {
        return lastPage.currentPage + 1;
      }
      return undefined;
    },
    initialPageParam: 1,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
    enabled
  });
};
