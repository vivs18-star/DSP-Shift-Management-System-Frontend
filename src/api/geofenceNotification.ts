import { geofenceNotificationRepository } from '@api/repositories/geofenceNotification';
import {
  GeofenceNotificationSettingWriteDTO,
  GeofenceNotificationBulkDTO
} from '@api/types/geofenceNotification.dto';
import { useQueryClient } from '@tanstack/react-query';

import { useMutation, useQuery } from '.';

export const geofenceNotificationQueryKeys = {
  all: () => ['geofence-notifications'] as const
};

export const useGetGeofenceNotificationSettings = (enabled = true) =>
  useQuery({
    queryKey: geofenceNotificationQueryKeys.all(),
    queryFn: () => geofenceNotificationRepository.getAll(),
    enabled,
    staleTime: 0
  });

export const useCreateGeofenceNotificationSetting = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['geofence-notifications', 'create'],
    mutationFn: (data: GeofenceNotificationSettingWriteDTO) =>
      geofenceNotificationRepository.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: geofenceNotificationQueryKeys.all()
      });
    }
  });
};

export const useUpdateGeofenceNotificationSetting = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['geofence-notifications', 'update'],
    mutationFn: ({
      id,
      data
    }: {
      id: string;
      data: Partial<GeofenceNotificationSettingWriteDTO>;
    }) => geofenceNotificationRepository.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: geofenceNotificationQueryKeys.all()
      });
    }
  });
};

export const useDeleteGeofenceNotificationSetting = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['geofence-notifications', 'delete'],
    mutationFn: (id: string) => geofenceNotificationRepository.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: geofenceNotificationQueryKeys.all()
      });
    }
  });
};

export const useReplaceGeofenceNotificationSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['geofence-notifications', 'replace-all'],
    mutationFn: (data: GeofenceNotificationBulkDTO) =>
      geofenceNotificationRepository.replaceAll(data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: geofenceNotificationQueryKeys.all()
      });
    }
  });
};
