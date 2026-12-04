import { useMutation, useQuery } from '@api/index';
import {
  accountDeletionRepository,
  publicAppConfigRepository
} from '@api/repositories/accountDeletion';
import {
  AccountDeletionState,
  CreateAccountDeletionRequestPayload,
  PublicAppConfig
} from '@api/types/accountDeletion.dto';
import { resolvePrivacyPolicyUrl } from '@api/utils/privacyPolicyUrl';
import { useQueryClient } from '@tanstack/react-query';

import type { AxiosError } from 'axios';

export {
  FALLBACK_PRIVACY_POLICY_URL,
  resolvePrivacyPolicyUrl
} from '@api/utils/privacyPolicyUrl';

export const accountDeletionQueryKeys = {
  mine: () => ['account-deletion-request', 'me'] as const,
  publicAppConfig: () => ['public-app-config'] as const
};

export const useMyAccountDeletionRequest = (enabled = true) =>
  useQuery<AccountDeletionState, AxiosError>({
    queryKey: accountDeletionQueryKeys.mine(),
    queryFn: () => accountDeletionRepository.getMine(),
    enabled,
    staleTime: 60_000
  });

export const useRequestAccountDeletion = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['account-deletion-request', 'create'],
    mutationFn: (payload: CreateAccountDeletionRequestPayload) =>
      accountDeletionRepository.request(payload),
    // The screen shows its own localized confirmation.
    showToast: false,
    onSuccess: (response) => {
      if (response?.data) {
        queryClient.setQueryData(
          accountDeletionQueryKeys.mine(),
          response.data
        );
      }
      void queryClient.invalidateQueries({
        queryKey: accountDeletionQueryKeys.mine()
      });
    }
  });
};

export const usePublicAppConfig = () =>
  useQuery<PublicAppConfig, AxiosError>({
    queryKey: accountDeletionQueryKeys.publicAppConfig(),
    queryFn: () => publicAppConfigRepository.getConfig(),
    staleTime: 1000 * 60 * 60,
    retry: false,
    refetchOnWindowFocus: false
  });

/** Privacy policy address for sign-in, set-password and Profile Settings. */
export const usePrivacyPolicyUrl = (preferred?: string | null): string => {
  const { data } = usePublicAppConfig();
  return resolvePrivacyPolicyUrl(preferred || data?.privacyPolicyUrl);
};
