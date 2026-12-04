import { useQueryClient, type UseQueryResult } from '@tanstack/react-query';

import {
  CARE_CHANGE_ACK_KEYS_NAME,
  careChangeAckQueryKeyMap
} from './common/careChangeAcknowledgement.queryKey';
import { careChangeAcknowledgementRepository } from './repositories/careChangeAcknowledgement';
import type {
  CareChangeEventEngagementDTO,
  ClientCareChangeEventDTO,
  PendingCareChangeAcknowledgementDTO
} from './types/careChangeAcknowledgement.dto';

import { useMutation, useQuery } from '.';

export const useGetPendingCareChangeAcknowledgements = (
  enabled = true,
  clientId?: string
): UseQueryResult<PendingCareChangeAcknowledgementDTO[]> => {
  return useQuery({
    queryKey: careChangeAckQueryKeyMap.pending(clientId),
    queryFn: () => careChangeAcknowledgementRepository.listPending(clientId),
    enabled,
    refetchOnWindowFocus: true,
    retry: false,
    showToast: false
  });
};

export const useAcknowledgeCareChange = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: [CARE_CHANGE_ACK_KEYS_NAME, 'acknowledge'],
    mutationFn: (params: { eventId: string; visitId?: string }) =>
      careChangeAcknowledgementRepository.acknowledge(
        params.eventId,
        params.visitId
      ),
    showToast: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [CARE_CHANGE_ACK_KEYS_NAME, 'pending']
      });
    }
  });
};

export const useGetClientCareChangeEvents = (
  clientId: string,
  enabled = true
): UseQueryResult<ClientCareChangeEventDTO[]> => {
  return useQuery({
    queryKey: careChangeAckQueryKeyMap.clientEvents(clientId),
    queryFn: () =>
      careChangeAcknowledgementRepository.listClientEvents(clientId),
    enabled: Boolean(clientId) && enabled,
    showToast: false
  });
};

export const useGetCareChangeEngagement = (
  eventId: string,
  enabled = true
): UseQueryResult<CareChangeEventEngagementDTO> => {
  return useQuery({
    queryKey: careChangeAckQueryKeyMap.engagement(eventId),
    queryFn: () => careChangeAcknowledgementRepository.getEngagement(eventId),
    enabled: Boolean(eventId) && enabled,
    showToast: false
  });
};
