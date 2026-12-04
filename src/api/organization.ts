import { useQueryClient } from '@tanstack/react-query';

import { organizationQueryKeyMap } from './common/organization.queryKey';
import {
  organizationRepository,
  OrganizationData
} from './repositories/organization';

import { useMutation, useQuery } from '.';

export const useGetOrganizationSettings = (options?: { enabled?: boolean }) => {
  const isOnline = navigator.onLine;
  const enabled = options?.enabled !== false;
  return useQuery<OrganizationData>({
    queryKey: organizationQueryKeyMap.getSettings(),
    queryFn: () => organizationRepository.getSettings(),
    enabled: isOnline && enabled
  });
};

export const useUpdateOrganizationSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: organizationQueryKeyMap.updateSettings(),
    mutationFn: (data: Partial<OrganizationData>) =>
      organizationRepository.updateSettings(data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: organizationQueryKeyMap.all
      });
    }
  });
};
