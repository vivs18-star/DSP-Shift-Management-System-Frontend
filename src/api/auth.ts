import { authQueryKey } from '@api/common/auth.querykey';
import { authRepository } from '@api/repositories';
import {
  ChangeOwnPasswordPayload,
  LoginCredentials,
  LoginResponse,
  RefreshTokenResponse,
  VerifyLoginOtpPayload
} from '@api/types/auth.dto';
import { ErrorResponse, showToast } from '@helper/index';
import { dispatchSetUser } from '@redux/dispatch/user.dispatch';
import { UseMutationOptions } from '@tanstack/react-query';
import { AxiosError } from 'axios';

import { useMutation, useQuery } from '@/api';

// For login auth operations
export const useLogin = (
  options?: UseMutationOptions<LoginResponse, AxiosError, LoginCredentials>
) => {
  return useMutation({
    mutationKey: authQueryKey.login(),
    mutationFn: async (
      credentials: LoginCredentials
    ): Promise<LoginResponse> => {
      const response = await authRepository.login(credentials);

      return response.data;
    },
    showToast: false,
    onError: (error) => {
      const axiosError = error as AxiosError<ErrorResponse>;
      if (
        axiosError.response?.status === 403 &&
        axiosError.response?.data?.message === 'Password change required'
      ) {
        return;
      }
      showToast(axiosError, 'ERROR');
    },
    ...options
  });
};

export const useValidateLink = (params: { token: string | null }) => {
  return useQuery({
    queryKey: ['validate-link'],
    queryFn: async () => {
      const response = await authRepository.validateToken(params);
      return response.data;
    }
  });
};

export const useValidateInviteToken = (params: { token: string }) => {
  return useQuery({
    queryKey: ['validate-invite-token', params.token],
    queryFn: async () => {
      const response = await authRepository.validateInviteToken(params);
      return response.data;
    },
    enabled: !!params.token && params.token.length > 0,
    retry: false,
    staleTime: 0
  });
};

export const useSetPassword = () => {
  return useMutation({
    mutationKey: authQueryKey.setPassword(),
    mutationFn: async (data: { token: string; new_password: string }) => {
      const response = await authRepository.setPassword(data);
      return response.data;
    },
    showToast: true
  });
};

export const useResetPassword = () => {
  return useMutation({
    mutationKey: authQueryKey.resetPassword(),
    mutationFn: async (data: { token: string; new_password: string }) => {
      const response = await authRepository.resetPassword(data);
      return response.data;
    },
    showToast: true
  });
};

export const useVerifyOTP = () => {
  return useMutation({
    mutationKey: authQueryKey.verifyOTP(),
    mutationFn: async (params: { email: string; otp: string }) => {
      const response = await authRepository.verifyOTP(params);
      return response.data;
    },
    showToast: true
  });
};

export const useVerifyLoginOtp = () => {
  return useMutation({
    mutationKey: authQueryKey.verifyLoginOtp(),
    mutationFn: async (params: VerifyLoginOtpPayload) => {
      const response = await authRepository.verifyLoginOtp(params);
      return response.data;
    },
    showToast: false
  });
};

export const useForgetPassword = () => {
  return useMutation({
    mutationKey: authQueryKey.forgetPassword(),
    mutationFn: async (data: { email: string }) => {
      const response = await authRepository.forgotPassword(data);
      return response.data;
    },
    showToast: true
  });
};

export const useMyPermissions = (enabled = true) => {
  return useQuery({
    queryKey: authQueryKey.myPermissions(),
    queryFn: async () => {
      const response = await authRepository.getMyPermissions();
      const perms = (
        response.data as {
          data?: Record<
            string,
            {
              canView: boolean;
              canCreate: boolean;
              canEdit: boolean;
              canDelete: boolean;
            }
          >;
        }
      )?.data;
      if (perms) {
        dispatchSetUser({ permissions: perms });
      }
      return { data: perms ?? {} };
    },
    // 5-minute cache: permissions rarely change mid-session.
    // refetchOnWindowFocus still ensures a deleted user is caught within one tab-switch.
    // No refetchInterval — polling every 60s caused excessive /me/permissions traffic while idle (see debug session 0091c8).
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
    retry: false,
    enabled
  });
};

export const useChangePassword = () => {
  return useMutation({
    mutationKey: authQueryKey.changePassword(),
    mutationFn: async (data: { new_password: string }) => {
      const response = await authRepository.changePassword(data);
      return response.data;
    },
    showToast: true
  });
};

export const useChangeOwnPassword = () => {
  return useMutation({
    mutationKey: authQueryKey.changeOwnPassword(),
    mutationFn: async (data: ChangeOwnPasswordPayload) => {
      const response = await authRepository.changeOwnPassword(data);
      return response.data;
    },
    showToast: true
  });
};

export const useRefreshToken = (
  options?: UseMutationOptions<
    RefreshTokenResponse,
    AxiosError,
    { refreshToken?: string }
  >
) => {
  return useMutation({
    mutationKey: authQueryKey.refreshToken(),
    mutationFn: async (data: {
      refreshToken?: string;
    }): Promise<RefreshTokenResponse> => {
      const response = await authRepository.refreshToken(data);

      return response.data;
    },
    showToast: true,
    ...options
  });
};
