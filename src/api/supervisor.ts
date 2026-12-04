import { axiosGet } from '@api/axios';
import { supervisorQueryKeyMap } from '@api/common/supervisor.queryKey';
import { useInfiniteQuery } from '@api/index';
import { combineName } from '@helper/index';

import { InfinitePageResponse } from '@/types';

import { visitRepository } from './repositories';
import { VisitCardResponse } from './types/supervisor.dto';

/** `/user` and `/patient` wrap their rows in a nested `data` envelope. */
type ListEnvelope<T> = { data?: { data?: T[]; hasMore?: boolean } };

export const useInfiniteVisitsQuery = (param?: object) => {
  return useInfiniteQuery<InfinitePageResponse<VisitCardResponse>>({
    queryKey: supervisorQueryKeyMap.visitsListsBySupervisor({ param }),
    queryFn: async ({ pageParam = 1 }) => {
      const response = await visitRepository.getAll<VisitCardResponse>({
        ...param,
        page: pageParam,
        limit: 20
      });
      // Return the whole page — `getNextPageParam` needs `hasMore`.
      return response.data;
    },

    getNextPageParam: (lastPage, allPages) => {
      if (!lastPage.hasMore || lastPage.rows.length === 0) return undefined;
      return allPages.length + 1;
    },
    initialPageParam: 1,
    refetchOnMount: false
  });
};

export const getCaregiverList = async (params: {
  limit?: number;
  page?: number;
  search?: string;
  sortColumn?: string;
  sortOrder?: string;
}) => {
  try {
    const res = await axiosGet<
      ListEnvelope<{ id: string; firstName: string; lastName: string }>
    >('/user', {
      params: {
        ...params,
        limit: params.limit || 20
      }
    });

    const caregiverList = res?.data?.data?.data || [];
    const hasMore = res.data?.data?.hasMore || false;

    const transformedList = caregiverList.map(
      (item: { id: string; firstName: string; lastName: string }) => {
        return {
          label: combineName({ names: [item.firstName, item.lastName] }),
          value: item.id,
          data: item
        };
      }
    );

    return {
      data: transformedList,
      hasMore: hasMore
    };
  } catch (error) {
    console.error('Failed to get caregiver list:', error);
    return {
      data: [],
      hasMore: false
    };
  }
};
export const getPatientList = async (params: {
  limit?: number;
  page?: number;
  search?: string;
  sortColumn?: string;
  sortOrder?: string;
}) => {
  try {
    const res = await axiosGet<ListEnvelope<{ id: string; name: string }>>(
      '/patient',
      {
        params: {
          ...params,
          limit: params.limit || 20
        }
      }
    );

    const patientList = res?.data?.data?.data || [];
    const hasMore = res.data?.data?.hasMore || false;

    const transformedList = patientList?.map(
      (item: { id: string; name: string }) => {
        return {
          label: item.name || '-',
          value: item.id,
          data: item
        };
      }
    );

    return {
      data: transformedList,
      hasMore: hasMore
    };
  } catch (error) {
    console.error('Failed to get patient list:', error);
    return {
      data: [],
      hasMore: false
    };
  }
};
