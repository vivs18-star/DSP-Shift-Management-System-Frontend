import { developerPortalTokenStorage } from '@api/developerPortalTokenStorage';
import { developerPortalRepository } from '@api/repositories/developerPortal';
import { useQueryClient } from '@tanstack/react-query';

import { useMutation, useQuery } from '@/api';

import type {
  DeveloperPortalLoginPayload,
  DeveloperPortalRegisterPayload,
  DeveloperPortalSession,
  PortalRole,
  PortalUser,
  PortalUsersFilters,
  PortalUserStatus
} from '@api/types/developerPortal.dto';

export const developerPortalQueryKey = {
  all: ['developer-portal'] as const,
  me: () => ['developer-portal', 'me'] as const,
  team: () => ['developer-portal', 'team'] as const,
  adminUsers: (filters: PortalUsersFilters = {}) =>
    ['developer-portal', 'admin-users', filters] as const
};

export const useDeveloperPortalRegister = () =>
  useMutation({
    mutationKey: ['developer-portal', 'register'],
    mutationFn: (payload: DeveloperPortalRegisterPayload) =>
      developerPortalRepository.register(payload),
    // Success and errors are shown inline on the registration screen.
    showToast: false
  });

/**
 * Signs in and stores the portal token. The org is fixed by the account on
 * the server, so there is nothing to choose and no org switcher.
 */
export const useDeveloperPortalLogin = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['developer-portal', 'login'],
    mutationFn: async (payload: DeveloperPortalLoginPayload) => {
      const response = await developerPortalRepository.login(payload);
      const { accessToken, expiresIn } = response.data;
      await developerPortalTokenStorage.setAccessToken(accessToken, expiresIn);
      queryClient.removeQueries({ queryKey: developerPortalQueryKey.all });
      return response;
    },
    // Errors (bad credentials, pending approval, disabled) are shown inline.
    showToast: false
  });
};

export const useDeveloperPortalLogout = () => {
  const queryClient = useQueryClient();
  return () => {
    developerPortalTokenStorage.clear();
    queryClient.removeQueries({ queryKey: developerPortalQueryKey.all });
  };
};

export const useDeveloperPortalSession = (enabled = true) =>
  useQuery<DeveloperPortalSession>({
    queryKey: developerPortalQueryKey.me(),
    queryFn: () => developerPortalRepository.me(),
    enabled,
    retry: false,
    staleTime: 60_000
  });

export const useDeveloperPortalAdminUsers = (
  filters: PortalUsersFilters,
  enabled = true
) =>
  useQuery<PortalUser[]>({
    queryKey: developerPortalQueryKey.adminUsers(filters),
    queryFn: () => developerPortalRepository.adminListUsers(filters),
    enabled,
    showToast: false
  });

export const useDeveloperPortalSetUserStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['developer-portal', 'admin-set-status'],
    mutationFn: ({
      id,
      status
    }: {
      id: string;
      status: Extract<PortalUserStatus, 'ENABLED' | 'DISABLED'>;
    }) => developerPortalRepository.adminSetUserStatus(id, status),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['developer-portal', 'admin-users']
      });
    },
    showToast: true
  });
};

export const useDeveloperPortalSetUserRole = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['developer-portal', 'admin-set-role'],
    mutationFn: ({ id, role }: { id: string; role: PortalRole }) =>
      developerPortalRepository.adminSetUserRole(id, role),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['developer-portal', 'admin-users']
      });
    },
    showToast: true
  });
};
