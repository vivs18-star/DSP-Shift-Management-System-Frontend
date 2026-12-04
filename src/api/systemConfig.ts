import { useMutation, useQuery } from '@api/index';
import { systemConfigRepository } from '@api/repositories/systemConfig';
import {
  SystemConfigItem,
  SystemConfigLookupItem
} from '@api/types/systemConfig.dto';
import { useQueryClient } from '@tanstack/react-query';

const systemConfigKeys = {
  byCategory: (category: string) => ['system-config', category] as const,
  lookup: (category: string) => ['system-config', 'lookup', category] as const,
  all: () => ['system-config', 'all'] as const
};

export const useGetSystemConfigByCategory = (category: string) => {
  return useQuery<SystemConfigItem[]>({
    queryKey: systemConfigKeys.byCategory(category),
    queryFn: () => systemConfigRepository.getByCategory(category),
    enabled: !!category,
    staleTime: 0
  });
};

/**
 * Display labels for actors without Settings access (DSP, care coordinator).
 */
export const useGetSystemConfigLookup = (category: string) => {
  return useQuery<SystemConfigLookupItem[]>({
    queryKey: systemConfigKeys.lookup(category),
    queryFn: () => systemConfigRepository.getLookupByCategory(category),
    enabled: !!category,
    staleTime: 0
  });
};

export const useGetAllSystemConfig = () => {
  return useQuery<Record<string, SystemConfigItem[]>>({
    queryKey: systemConfigKeys.all(),
    queryFn: () => systemConfigRepository.getAll(),
    staleTime: 0
  });
};

export const useCreateSystemConfig = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['system-config', 'create'],
    mutationFn: (data: {
      category: string;
      label: string;
      metadata?: Record<string, unknown>;
      showWhenCheckedItemIds?: string[];
    }) => systemConfigRepository.create(data),
    onSuccess: (
      _data: unknown,
      variables: {
        category: string;
        label: string;
        metadata?: Record<string, unknown>;
        showWhenCheckedItemIds?: string[];
      }
    ) => {
      queryClient.invalidateQueries({
        queryKey: systemConfigKeys.byCategory(variables.category)
      });
      queryClient.invalidateQueries({
        queryKey: systemConfigKeys.lookup(variables.category)
      });
      queryClient.invalidateQueries({ queryKey: systemConfigKeys.all() });
    }
  });
};

export const useUpdateSystemConfig = (category: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['system-config', 'update'],
    mutationFn: ({
      id,
      data
    }: {
      id: string;
      data: {
        label?: string;
        metadata?: Record<string, unknown>;
        showWhenCheckedItemIds?: string[];
      };
    }) => systemConfigRepository.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: systemConfigKeys.byCategory(category)
      });
      queryClient.invalidateQueries({
        queryKey: systemConfigKeys.lookup(category)
      });
      queryClient.invalidateQueries({ queryKey: systemConfigKeys.all() });
    }
  });
};

export const useDeleteSystemConfig = (category: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['system-config', 'delete'],
    mutationFn: (id: string) => systemConfigRepository.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: systemConfigKeys.byCategory(category)
      });
      queryClient.invalidateQueries({
        queryKey: systemConfigKeys.lookup(category)
      });
      queryClient.invalidateQueries({ queryKey: systemConfigKeys.all() });
    }
  });
};

export const useReorderSystemConfig = (category: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['system-config', 'reorder'],
    mutationFn: (orderedIds: string[]) =>
      systemConfigRepository.reorder({ category, orderedIds }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: systemConfigKeys.byCategory(category)
      });
      queryClient.invalidateQueries({
        queryKey: systemConfigKeys.lookup(category)
      });
      queryClient.invalidateQueries({ queryKey: systemConfigKeys.all() });
    }
  });
};
