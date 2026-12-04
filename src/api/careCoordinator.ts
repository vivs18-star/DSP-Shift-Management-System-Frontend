import { careCoordinatorQueryKeyMap } from '@api/common/careCoordinator.queryKey';
import { FILES_QUERY_KEYS } from '@api/common/files.queryKey';
import { careCoordinatorRepository } from '@api/repositories/careCoordinator';
import { PaginatedData } from '@api/types';
import {
  CareCoordinatorCreatePayload,
  CareCoordinatorDTO,
  CareCoordinatorUpdatePayload
} from '@api/types/careCoordinator.dto';
import { UseQueryResult, useQueryClient } from '@tanstack/react-query';

import { useMutation, useQuery } from '.';

export const useGetCareCoordinatorList = <T = CareCoordinatorDTO>(
  params: object
): UseQueryResult<PaginatedData<T> & { data: Partial<T>[] }> => {
  return useQuery({
    queryKey: careCoordinatorQueryKeyMap.list(params),
    queryFn: async () => {
      const response = await careCoordinatorRepository.getList<T>(params);
      return response as unknown as PaginatedData<T> & { data: Partial<T>[] };
    },
    experimental_prefetchInRender: true
  });
};

export const useGetCareCoordinatorById = (
  id: string | null,
  enabled: boolean
): UseQueryResult<CareCoordinatorDTO | undefined> => {
  return useQuery({
    queryKey: careCoordinatorQueryKeyMap.detail(id ?? ''),
    queryFn: async () => {
      if (!id) throw new Error('Missing id');
      return careCoordinatorRepository.getById(id);
    },
    enabled: enabled && !!id
  });
};

export const useCreateCareCoordinator = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CareCoordinatorCreatePayload) =>
      careCoordinatorRepository.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [careCoordinatorQueryKeyMap.list()[0]]
      });
    }
  });
};

export const useUpdateCareCoordinator = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CareCoordinatorUpdatePayload) =>
      careCoordinatorRepository.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [careCoordinatorQueryKeyMap.list()[0]]
      });
      queryClient.invalidateQueries({
        queryKey: careCoordinatorQueryKeyMap.detail(id)
      });
    }
  });
};

/** Soft-deletes the care coordinator (server sets deletedAt; row is not destroyed). */
export const useSoftDeleteCareCoordinator = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => careCoordinatorRepository.softDelete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [careCoordinatorQueryKeyMap.list()[0]]
      });
    }
  });
};

export const useUploadCareCoordinatorFiles = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, formData }: { id: string; formData: FormData }) =>
      careCoordinatorRepository.uploadFiles(id, formData),
    showToast: true,
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: careCoordinatorQueryKeyMap.detail(variables.id)
      });
      queryClient.invalidateQueries({
        queryKey: [FILES_QUERY_KEYS.BY_CARE_COORDINATOR, variables.id]
      });
      queryClient.invalidateQueries({
        queryKey: [FILES_QUERY_KEYS.ADMIN_LIST]
      });
      queryClient.invalidateQueries({
        queryKey: [FILES_QUERY_KEYS.ADMIN_BUCKETS]
      });
    }
  });
};
