import { useQueryClient, type UseQueryResult } from '@tanstack/react-query';

import { emergencyPlanQueryKeyMap } from './common/emergencyPlan.queryKey';
import { emergencyPlanRepository } from './repositories/emergencyPlan';
import {
  CreateEmergencyPlanPayload,
  EmergencyPlanDTO,
  UpdateEmergencyPlanPayload
} from './types/emergencyPlan.dto';

import { useMutation, useQuery } from '.';

const invalidateLists = (queryClient: ReturnType<typeof useQueryClient>) => {
  queryClient.invalidateQueries({ queryKey: ['emergency-plans'] });
};

export const useEmergencyPlans = (
  clientId?: string,
  enabled = true
): UseQueryResult<EmergencyPlanDTO[]> => {
  return useQuery({
    queryKey: emergencyPlanQueryKeyMap.list(clientId),
    queryFn: async () => {
      const response = await emergencyPlanRepository.list(clientId);
      return { data: (response.data?.data ?? []) as EmergencyPlanDTO[] };
    },
    enabled,
    // A superseded / withdrawn plan must drop off screen as soon as possible.
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always'
  });
};

/** Manual cache refresh for every emergency-plan list and detail. */
export const useRefreshEmergencyPlans = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ['emergency-plans'] });
};

export const useCreateEmergencyPlan = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateEmergencyPlanPayload) => {
      const response = await emergencyPlanRepository.create(payload);
      return response.data;
    },
    showToast: false,
    onSuccess: () => invalidateLists(queryClient)
  });
};

export const useUpdateEmergencyPlan = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      data
    }: {
      id: string;
      data: UpdateEmergencyPlanPayload;
    }) => {
      const response = await emergencyPlanRepository.update(id, data);
      return response.data;
    },
    showToast: false,
    onSuccess: () => invalidateLists(queryClient)
  });
};

export const useDeleteEmergencyPlan = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await emergencyPlanRepository.remove(id);
      return response.data;
    },
    showToast: false,
    onSuccess: () => invalidateLists(queryClient)
  });
};
