import { useQueryClient } from '@tanstack/react-query';

import {
  NOTIFICATION_TEMPLATE_KEYS,
  notificationTemplateQueryKeyMap
} from './common/notificationTemplate.queryKey';
import { notificationTemplateRepository } from './repositories/notificationTemplate';
import {
  CreateNotificationTemplatePayload,
  NotificationBuilderOptionsParams,
  UpdateNotificationTemplatePayload,
  UpsertNotificationTemplateAvailabilityPayload
} from './types/notificationTemplate.dto';

import { useMutation, useQuery } from '.';

/** Module → field catalog used by the System Options "Fields" picker. */
export const useGetNotificationTemplateCatalog = (enabled = true) =>
  useQuery({
    queryKey: notificationTemplateQueryKeyMap.notificationTemplateCatalog(),
    queryFn: async () => notificationTemplateRepository.getCatalog(),
    enabled,
    staleTime: 5 * 60_000
  });

/** Active templates the workflow builder may offer for a module/field. */
export const useGetNotificationBuilderOptions = (
  params: NotificationBuilderOptionsParams,
  enabled = true
) =>
  useQuery({
    queryKey:
      notificationTemplateQueryKeyMap.notificationTemplateBuilderOptions(
        params
      ),
    queryFn: async () =>
      notificationTemplateRepository.getBuilderOptions(params),
    enabled: enabled && Boolean(params.module)
  });

const invalidateBuilderOptions = (
  queryClient: ReturnType<typeof useQueryClient>
) =>
  void queryClient.invalidateQueries({
    queryKey: [NOTIFICATION_TEMPLATE_KEYS.NOTIFICATION_TEMPLATE_BUILDER_OPTIONS]
  });

export const useGetNotificationTemplates = (params?: object) =>
  useQuery({
    queryKey: notificationTemplateQueryKeyMap.notificationTemplateList(params),
    queryFn: async () =>
      notificationTemplateRepository.getNotificationTemplates(params)
  });

export const useCreateNotificationTemplate = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['createNotificationTemplate'],
    mutationFn: (data: CreateNotificationTemplatePayload) =>
      notificationTemplateRepository.createNotificationTemplate(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [NOTIFICATION_TEMPLATE_KEYS.NOTIFICATION_TEMPLATE_LIST]
      });
      void queryClient.invalidateQueries({
        queryKey: [
          NOTIFICATION_TEMPLATE_KEYS.NOTIFICATION_TEMPLATE_AVAILABILITY
        ]
      });
    }
  });
};

export const useGetNotificationTemplateAvailability = () =>
  useQuery({
    queryKey:
      notificationTemplateQueryKeyMap.notificationTemplateAvailability(),
    queryFn: async () => notificationTemplateRepository.getAvailability()
  });

export const useUpsertNotificationTemplateAvailability = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['upsertNotificationTemplateAvailability'],
    mutationFn: (data: UpsertNotificationTemplateAvailabilityPayload) =>
      notificationTemplateRepository.upsertAvailability(data),
    showToast: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [
          NOTIFICATION_TEMPLATE_KEYS.NOTIFICATION_TEMPLATE_AVAILABILITY
        ]
      });
      invalidateBuilderOptions(queryClient);
    }
  });
};

export const useUpdateNotificationTemplate = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['updateNotificationTemplate'],
    mutationFn: ({
      id,
      data
    }: {
      id: string;
      data: UpdateNotificationTemplatePayload;
    }) => notificationTemplateRepository.updateNotificationTemplate(id, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [NOTIFICATION_TEMPLATE_KEYS.NOTIFICATION_TEMPLATE_LIST]
      });
      void queryClient.invalidateQueries({
        queryKey: [
          NOTIFICATION_TEMPLATE_KEYS.NOTIFICATION_TEMPLATE_AVAILABILITY
        ]
      });
    }
  });
};

export const useUpdateNotificationTemplateStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['updateNotificationTemplateStatus'],
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      notificationTemplateRepository.updateNotificationTemplateStatus(
        id,
        isActive
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [NOTIFICATION_TEMPLATE_KEYS.NOTIFICATION_TEMPLATE_LIST]
      });
      invalidateBuilderOptions(queryClient);
    }
  });
};

export const useDeleteNotificationTemplate = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['deleteNotificationTemplate'],
    mutationFn: (id: string) =>
      notificationTemplateRepository.deleteNotificationTemplate(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [NOTIFICATION_TEMPLATE_KEYS.NOTIFICATION_TEMPLATE_LIST]
      });
      void queryClient.invalidateQueries({
        queryKey: [
          NOTIFICATION_TEMPLATE_KEYS.NOTIFICATION_TEMPLATE_AVAILABILITY
        ]
      });
    }
  });
};
