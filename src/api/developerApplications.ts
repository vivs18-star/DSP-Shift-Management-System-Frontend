import { developerApplicationsQueryKeyMap } from '@api/common/developerApplications.queryKey';
import { useMutation, useQuery } from '@api/index';
import { developerApplicationsRepository } from '@api/repositories/developerApplications';
import { useQueryClient } from '@tanstack/react-query';

import type {
  CreateDeveloperApplicationPayload,
  DeveloperApplication,
  DeveloperApplicationDetail
} from '@api/types/developerApplications.dto';
import type { AxiosError } from 'axios';

const invalidateDeveloperApplications = (
  queryClient: ReturnType<typeof useQueryClient>
) =>
  void queryClient.invalidateQueries({
    queryKey: developerApplicationsQueryKeyMap.all()
  });

export const useDeveloperApplications = (enabled = true) =>
  useQuery<DeveloperApplication[], AxiosError>({
    queryKey: developerApplicationsQueryKeyMap.list(),
    queryFn: () => developerApplicationsRepository.list(),
    enabled,
    staleTime: 10_000
  });

export const useDeveloperApplicationDetail = (id: string | undefined) =>
  useQuery<DeveloperApplicationDetail, AxiosError>({
    queryKey: developerApplicationsQueryKeyMap.detail(id ?? ''),
    queryFn: () => developerApplicationsRepository.getById(id!),
    enabled: Boolean(id),
    staleTime: 10_000
  });

export const useCreateDeveloperApplication = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateDeveloperApplicationPayload) =>
      developerApplicationsRepository.create(payload),
    onSuccess: () => invalidateDeveloperApplications(queryClient)
  });
};

/*
 * Issue and rotate return the one-time API key. `gcTime: 0` drops the
 * mutation result from the cache as soon as nothing observes it, and callers
 * `reset()` the mutation once they have moved the key into local state.
 */

export const useIssueSandboxCredential = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      developerApplicationsRepository.issueSandboxCredential(id),
    onSuccess: () => invalidateDeveloperApplications(queryClient),
    gcTime: 0
  });
};

export const useRotateSandboxCredential = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      developerApplicationsRepository.rotateSandboxCredential(id),
    onSuccess: () => invalidateDeveloperApplications(queryClient),
    gcTime: 0
  });
};

export const useRevokeSandboxCredential = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      developerApplicationsRepository.revokeSandboxCredential(id),
    onSuccess: () => invalidateDeveloperApplications(queryClient)
  });
};
