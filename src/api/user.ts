import { useEffect, useState } from 'react';

import { loadFilePreviewObjectUrl } from '@api/files';
import { sessionUserFromProfile } from '@api/utils/sessionUserProfile';
import { resyncNotificationsForLanguageChange } from '@api/utils/syncNotifications';
import { ACTION_ITEM_KEY_NAME } from '@features/admin/ActionCenter/api/query-keys';
import { dispatchSetUser } from '@redux/dispatch/user.dispatch';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import { UseQueryResult, useQueryClient } from '@tanstack/react-query';

import { CreateUserSchemaType, InviteUserSchemaType } from '@/types';

import { careAvailabilityKeys } from './common/careAvailability.queryKey';
import { USER_KEYS_NAME, userQueryKeyMap } from './common/user.queryKey';
import { userRepository } from './repositories/user';
import { PaginatedData, ResponseData } from './types';
import {
  CompleteWelcomePreferencesDTO,
  NotificationPreferencesDTO,
  SelfProfileDTO,
  UpdateCommunicationPreferencesDTO,
  UpdateDisplayPreferencesDTO,
  UpdateLanguagePreferenceDTO,
  UpdateSecuritySettingsDTO,
  UpdateSelfProfileDTO,
  UserDTO
} from './types/user.dto';

import { useMutation, useQuery } from '.';

import type { UpdateCareAvailabilityDTO } from '@features/care-availability/careAvailabilityTypes';

export type UserListQueryParams = Record<string, unknown> & {
  enabled?: boolean;
};

export const useGetUserList = <T = unknown>(
  params: UserListQueryParams
): UseQueryResult<PaginatedData<T>> => {
  const { enabled = true, ...queryParams } = params;
  return useQuery<PaginatedData<T>>({
    queryKey: userQueryKeyMap.userList(queryParams),
    queryFn: () => userRepository.getUserList<T>(queryParams),
    enabled
  });
};

export const useGetMyProfile = (): UseQueryResult<SelfProfileDTO> => {
  return useQuery({
    queryKey: userQueryKeyMap.myProfile(),
    queryFn: () => userRepository.getMyProfile()
  });
};

/**
 * Restores the signed-in user's identity (name, role) from `GET /user/me`
 * when the session has a token but the persisted Redux user lost it. The
 * store is updated inside the query so routing and the header see the role
 * as soon as the query settles.
 */
export const useHydrateSessionUser = (enabled: boolean) => {
  return useQuery({
    queryKey: [USER_KEYS_NAME.MY_PROFILE, 'session-hydration'] as const,
    queryFn: async () => {
      const response = await userRepository.getMyProfile();
      if (response?.data) {
        dispatchSetUser(sessionUserFromProfile(response.data));
      }
      return response;
    },
    enabled,
    // One retry for a transient failure (timeout, network blip) before the
    // guard gives up and decides access without the profile. A 401 is left to
    // the token-refresh flow.
    retry: (failureCount, error) =>
      failureCount < 1 &&
      !(
        error &&
        typeof error === 'object' &&
        'response' in error &&
        (error as { response?: { status?: number } }).response?.status === 401
      ),
    staleTime: 0,
    refetchOnWindowFocus: false
  });
};

export const useGetMyNotificationPreferences =
  (): UseQueryResult<NotificationPreferencesDTO> => {
    return useQuery({
      queryKey: userQueryKeyMap.myNotificationPreferences(),
      queryFn: () => userRepository.getMyNotificationPreferences()
    });
  };

export const useGetUserById = (
  params: { id: string; columns?: string[] },
  enabled: boolean
): UseQueryResult<ResponseData<UserDTO>> => {
  return useQuery({
    queryKey: userQueryKeyMap.getUserById(params.id),
    queryFn: async () => {
      const response = await userRepository.getUserById(params);
      return response;
    },
    enabled
  });
};

export const useGetManyUserByIds = (
  params: { ids: string[]; columns?: string[] },
  enabled: boolean
) => {
  return useQuery({
    queryKey: userQueryKeyMap.getManyUserByIds(params.ids),
    queryFn: async () => {
      const response = await userRepository.getManyUserByIds(params);
      return response;
    },
    enabled
  });
};

export const useGetDSPClients = (
  id: string,
  enabled: boolean
): UseQueryResult<{ clientIds: string[] }> => {
  return useQuery({
    queryKey: userQueryKeyMap.getDSPClients(id),
    queryFn: async () => {
      const response = await userRepository.getDSPClients(id);
      return { data: response.data };
    },
    enabled
  });
};

export const useCreateUser = () => {
  return useMutation({
    mutationKey: userQueryKeyMap.createUser(),
    mutationFn: (data: CreateUserSchemaType) => {
      return userRepository.createUser(data);
    }
  });
};

export const useInviteUser = () => {
  return useMutation({
    mutationKey: userQueryKeyMap.inviteUser(),
    mutationFn: (data: InviteUserSchemaType) => {
      return userRepository.inviteUser(data);
    },
    showToast: true
  });
};

export const useUpdateUser = (id: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: userQueryKeyMap.updateUser(id),
    mutationFn: (data: Partial<CreateUserSchemaType>) => {
      return userRepository.updateUser(id, data);
    },
    onSuccess: () => {
      if (id) {
        queryClient.invalidateQueries({
          queryKey: userQueryKeyMap.getUserById(id)
        });
        queryClient.invalidateQueries({
          queryKey: userQueryKeyMap.getDSPClients(id)
        });
      }
      queryClient.invalidateQueries({
        queryKey: [USER_KEYS_NAME.LIST]
      });
    }
  });
};

export { careAvailabilityKeys };

export const useMyCareAvailability = () => {
  return useQuery({
    queryKey: careAvailabilityKeys.me(),
    queryFn: () => userRepository.getMyCareAvailability(),
    // Accepting new clients can change outside the app (email Yes/No offer),
    // so every open of the profile reads the current value.
    staleTime: 0
  });
};

export const useUpdateMyCareAvailability = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ['update-care-availability', 'me'],
    mutationFn: (data: UpdateCareAvailabilityDTO) => {
      return userRepository.updateMyCareAvailability(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: careAvailabilityKeys.me()
      });
    }
  });
};

export const useDspCareAvailability = (id: string, enabled = true) => {
  return useQuery({
    queryKey: careAvailabilityKeys.byId(id),
    queryFn: () => userRepository.getDspCareAvailability(id),
    enabled: enabled && !!id,
    // See useMyCareAvailability: the email offer updates this server-side.
    staleTime: 0
  });
};

export const useUpdateDspCareAvailability = (id: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ['update-care-availability', id],
    mutationFn: (data: UpdateCareAvailabilityDTO) => {
      return userRepository.updateDspCareAvailability(id, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: careAvailabilityKeys.byId(id)
      });
    }
  });
};

export const useUpdateMyProfile = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: userQueryKeyMap.myProfile(),
    mutationFn: (data: UpdateSelfProfileDTO) => {
      return userRepository.updateMyProfile(data);
    },
    showToast: true,
    onSuccess: (response) => {
      queryClient.invalidateQueries({
        queryKey: userQueryKeyMap.myProfile()
      });
      const profile = response.data;
      if (profile) {
        dispatchSetUser({
          firstName: profile.firstName,
          lastName: profile.lastName,
          email: profile.email,
          role: profile.role
        });
      }
    }
  });
};

export const useUpdateMyNotificationPreferences = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: userQueryKeyMap.myNotificationPreferences(),
    mutationFn: (data: NotificationPreferencesDTO) => {
      return userRepository.updateMyNotificationPreferences(data);
    },
    showToast: false,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: userQueryKeyMap.myNotificationPreferences()
      });
    }
  });
};

export const useUpdateMySecuritySettings = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: userQueryKeyMap.mySecuritySettings(),
    mutationFn: (data: UpdateSecuritySettingsDTO) => {
      return userRepository.updateMySecuritySettings(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: userQueryKeyMap.myProfile()
      });
      queryClient.invalidateQueries({
        queryKey: userQueryKeyMap.mySecuritySettings()
      });
    }
  });
};

export const useUpdateMyLanguagePreference = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: userQueryKeyMap.myLanguagePreference(),
    mutationFn: (data: UpdateLanguagePreferenceDTO) => {
      return userRepository.updateMyLanguagePreference(data);
    },
    showToast: false,
    onSuccess: (response) => {
      queryClient.invalidateQueries({
        queryKey: userQueryKeyMap.myProfile()
      });
      const preferredLanguage = response.data?.preferredLanguage;
      if (preferredLanguage) {
        dispatchSetUser({ preferredLanguage });
      }
    }
  });
};

export const useUpdateMyDisplayPreferences = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: userQueryKeyMap.myDisplayPreferences(),
    mutationFn: (data: UpdateDisplayPreferencesDTO) =>
      userRepository.updateMyDisplayPreferences(data),
    showToast: false,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: userQueryKeyMap.myProfile()
      });
    }
  });
};

export const useUpdateMyCommunicationPreferences = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: userQueryKeyMap.myCommunicationPreferences(),
    mutationFn: (data: UpdateCommunicationPreferencesDTO) =>
      userRepository.updateMyCommunicationPreferences(data),
    showToast: false,
    onSuccess: (response) => {
      queryClient.invalidateQueries({
        queryKey: userQueryKeyMap.myProfile()
      });
      const email = response.data?.email;
      if (email) {
        dispatchSetUser({ email });
      }
    }
  });
};

export const useCompleteWelcomePreferences = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: userQueryKeyMap.myWelcomePreferences(),
    mutationFn: (data: CompleteWelcomePreferencesDTO) =>
      userRepository.completeMyWelcomePreferences(data),
    showToast: false,
    onSuccess: async (response) => {
      queryClient.invalidateQueries({
        queryKey: userQueryKeyMap.myProfile()
      });

      const profile = response.data;
      if (profile?.preferredLanguage) {
        dispatchSetUser({ preferredLanguage: profile.preferredLanguage });
      }

      void queryClient.invalidateQueries({ queryKey: ['my-chats'] });
      void queryClient.invalidateQueries({
        queryKey: [ACTION_ITEM_KEY_NAME.LIST]
      });
      await resyncNotificationsForLanguageChange();
    }
  });
};

export const useUpdateUserStatus = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: {
      id: string;
      data: Partial<CreateUserSchemaType>;
    }) => {
      return userRepository.updateUser(params.id, params.data);
    },
    onSuccess: (_data, variables) => {
      const { id } = variables;
      if (id) {
        queryClient.invalidateQueries({
          queryKey: userQueryKeyMap.getUserById(id)
        });
      }
      queryClient.invalidateQueries({
        queryKey: [USER_KEYS_NAME.LIST]
      });
    }
  });
};

export const useDeleteUser = () => {
  return useMutation({
    mutationKey: userQueryKeyMap.deleteUser(),
    mutationFn: async (id: string) => {
      return userRepository.deleteUser(id);
    }
  });
};

export const useReinviteUser = () => {
  return useMutation({
    mutationKey: userQueryKeyMap.reinviteUser(),
    mutationFn: async (id: string) => {
      return userRepository.reinviteUser(id);
    },
    showToast: true
  });
};

export async function fetchUserProfileImageBlob(): Promise<{
  blob: Blob;
  filename: string;
}> {
  return userRepository.downloadMyProfileImageToBlob();
}

export const useMyProfileImageUrl = (
  enabled = true,
  profileImageFileId?: string | null
): { imageUrl: string | null; isLoading: boolean } => {
  const userId = useAppSelector((state) => currentUser(state).id);
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  const { data: imageBlob, isLoading } = useQuery<Blob | null>({
    queryKey: userQueryKeyMap.myProfileImage(profileImageFileId ?? undefined),
    enabled: Boolean(userId) && enabled,
    queryFn: async () => {
      try {
        if (profileImageFileId) {
          const objectUrl = await loadFilePreviewObjectUrl(profileImageFileId);
          if (objectUrl) {
            const res = await fetch(objectUrl);
            const blob = await res.blob();
            URL.revokeObjectURL(objectUrl);
            return { data: blob };
          }
        }
        const { blob } = await userRepository.downloadMyProfileImageToBlob();
        return { data: blob };
      } catch {
        return { data: null };
      }
    },
    // A 404 just means no photo yet. Upload and remove invalidate this query.
    refetchOnWindowFocus: false,
    staleTime: 60_000
  });

  useEffect(() => {
    if (!imageBlob) {
      setImageUrl(null);
      return;
    }

    const objectUrl = URL.createObjectURL(imageBlob);
    setImageUrl(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [imageBlob]);

  return {
    imageUrl,
    isLoading
  };
};

export const useUploadMyProfileImage = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: userQueryKeyMap.myProfileImage(),
    mutationFn: (file: File) => userRepository.uploadMyProfileImage(file),
    showToast: true,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: userQueryKeyMap.myProfileImage()
      });
    }
  });
};

export const useRemoveMyProfileImage = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => userRepository.removeMyProfileImage(),
    showToast: true,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: userQueryKeyMap.myProfileImage()
      });
    }
  });
};
