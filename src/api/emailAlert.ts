import { keepPreviousData, useQueryClient } from '@tanstack/react-query';

import {
  EMAIL_ALERT_KEYS,
  emailAlertQueryKeyMap
} from './common/emailAlert.queryKey';
import { emailAlertRepository } from './repositories/emailAlert';
import {
  CreateEmailAlertPayload,
  UpdateEmailAlertPayload,
  UpdateHardCodedEmailAlertPayload
} from './types/emailAlert.dto';

import { useMutation, useQuery } from '.';

export const useGetEmailAlerts = (params?: object) => {
  return useQuery({
    queryKey: emailAlertQueryKeyMap.emailAlertList(params),
    queryFn: async () => emailAlertRepository.getEmailAlerts(params),
    placeholderData: keepPreviousData
  });
};

export const useGetEmailAlertDeliveryLogs = (
  id: string,
  params?: object,
  enabled?: boolean
) => {
  return useQuery({
    queryKey: emailAlertQueryKeyMap.deliveryLogs(id, params),
    queryFn: async () =>
      emailAlertRepository.getEmailAlertDeliveryLogs(id, params),
    enabled
  });
};

export const useGetEmailAlertRecipientOptions = () => {
  return useQuery({
    queryKey: emailAlertQueryKeyMap.recipientOptions(),
    queryFn: async () => emailAlertRepository.getRecipientOptions()
  });
};

export const useCreateEmailAlert = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['createEmailAlert'],
    mutationFn: (data: CreateEmailAlertPayload) =>
      emailAlertRepository.createEmailAlert(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [EMAIL_ALERT_KEYS.EMAIL_ALERT_LIST]
      });
    }
  });
};

export const useUpdateEmailAlert = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['updateEmailAlert'],
    mutationFn: ({ id, data }: { id: string; data: UpdateEmailAlertPayload }) =>
      emailAlertRepository.updateEmailAlert(id, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [EMAIL_ALERT_KEYS.EMAIL_ALERT_LIST]
      });
    }
  });
};

export const useUpdateEmailAlertStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['updateEmailAlertStatus'],
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      emailAlertRepository.updateEmailAlertStatus(id, isActive),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [EMAIL_ALERT_KEYS.EMAIL_ALERT_LIST]
      });
    }
  });
};

export const useDeleteEmailAlert = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['deleteEmailAlert'],
    mutationFn: (id: string) => emailAlertRepository.deleteEmailAlert(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [EMAIL_ALERT_KEYS.EMAIL_ALERT_LIST]
      });
    }
  });
};

export const useGetHardCodedEmailAlerts = () => {
  return useQuery({
    queryKey: emailAlertQueryKeyMap.hardCodedAlerts(),
    queryFn: async () => emailAlertRepository.getHardCodedEmailAlerts()
  });
};

export const useUpdateHardCodedEmailAlert = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['updateHardCodedEmailAlert'],
    mutationFn: ({
      key,
      data
    }: {
      key: string;
      data: UpdateHardCodedEmailAlertPayload;
    }) => emailAlertRepository.updateHardCodedEmailAlert(key, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [EMAIL_ALERT_KEYS.HARD_CODED_EMAIL_ALERTS]
      });
    }
  });
};

export const useGetHardCodedEmailAlertDeliveryLogs = (
  key: string,
  params?: object,
  enabled?: boolean
) => {
  return useQuery({
    queryKey: emailAlertQueryKeyMap.hardCodedDeliveryLogs(key, params),
    queryFn: async () =>
      emailAlertRepository.getHardCodedEmailAlertDeliveryLogs(key, params),
    enabled
  });
};

export const useResendHardCodedEmailAlertLog = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['resendHardCodedEmailAlertLog'],
    mutationFn: ({ key, logId }: { key: string; logId: string }) =>
      emailAlertRepository.resendHardCodedEmailAlertLog(key, logId),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: [
          EMAIL_ALERT_KEYS.HARD_CODED_EMAIL_ALERT_DELIVERY_LOGS,
          variables.key
        ]
      });
    }
  });
};

export const useResendHardCodedEmailAlertBatch = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['resendHardCodedEmailAlertBatch'],
    mutationFn: ({ key, batchId }: { key: string; batchId: string }) =>
      emailAlertRepository.resendHardCodedEmailAlertBatch(key, batchId),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: [
          EMAIL_ALERT_KEYS.HARD_CODED_EMAIL_ALERT_DELIVERY_LOGS,
          variables.key
        ]
      });
    }
  });
};
