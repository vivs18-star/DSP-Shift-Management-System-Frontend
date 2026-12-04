import { useEffect, useState } from 'react';

import { useMutation, useQuery, type QueryEnvelope } from '@api/index';
import { visitRepository } from '@api/repositories';
import { useQueryClient } from '@tanstack/react-query';

import { socket } from '@/socket/index';

import { myConfirmationRefetchInterval } from './careSessionPoll';

import type {
  CareSessionDTO,
  TwoToOneConfirmationDTO,
  ConfirmationRespondPayload
} from '@api/types/careSession.dto';

export const careSessionQueryKey = {
  session: (sessionId: string) => ['care-session', sessionId],
  myConfirmation: () => ['my-care-session-confirmation'],
  confirmation: (sessionId: string) => ['care-session-confirmation', sessionId],
  confirmations: (sessionId: string) => [
    'care-session-confirmations',
    sessionId
  ]
};

export const useGetMyPendingConfirmation = (enabled: boolean) => {
  const [socketConnected, setSocketConnected] = useState(
    () => socket.connected
  );

  useEffect(() => {
    const syncConnection = () => {
      setSocketConnected(socket.connected);
    };
    socket.on('connect', syncConnection);
    socket.on('disconnect', syncConnection);
    syncConnection();
    return () => {
      socket.off('connect', syncConnection);
      socket.off('disconnect', syncConnection);
    };
  }, []);

  return useQuery<TwoToOneConfirmationDTO | null>({
    queryKey: careSessionQueryKey.myConfirmation(),
    queryFn: async (): Promise<
      QueryEnvelope<TwoToOneConfirmationDTO | null>
    > => {
      const response = await visitRepository.get<{
        data: TwoToOneConfirmationDTO | null;
      }>('/visit/care-session/my-confirmation');
      return { data: response.data?.data ?? null };
    },
    enabled,
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    retry: false,
    // Socket `TWO_TO_ONE_CONFIRM_REQUEST` and a connect refetch are the live
    // path. Poll only while the socket is down.
    refetchInterval: (query) =>
      myConfirmationRefetchInterval({
        enabled,
        socketConnected,
        fetchFailureCount: query.state.fetchFailureCount
      })
  });
};

export const useGetCareSession = (sessionId: string | null) =>
  useQuery<CareSessionDTO>({
    queryKey: careSessionQueryKey.session(sessionId ?? ''),
    queryFn: async () => {
      const response = await visitRepository.get<{ data: CareSessionDTO }>(
        `/visit/care-session/${sessionId}`
      );
      return response.data;
    },
    enabled: !!sessionId
  });

export const useGetPendingConfirmation = (sessionId: string | null) =>
  useQuery<TwoToOneConfirmationDTO | null>({
    queryKey: careSessionQueryKey.confirmation(sessionId ?? ''),
    queryFn: async (): Promise<
      QueryEnvelope<TwoToOneConfirmationDTO | null>
    > => {
      const response = await visitRepository.get<{
        data: TwoToOneConfirmationDTO | null;
      }>(`/visit/care-session/${sessionId}/confirmation`);
      return { data: response.data?.data ?? null };
    },
    enabled: !!sessionId,
    refetchInterval: (query) =>
      query.state.data?.response === 'PENDING' ? 15_000 : false
  });

export const useGetSessionConfirmations = (sessionId: string | null) =>
  useQuery<TwoToOneConfirmationDTO[]>({
    queryKey: careSessionQueryKey.confirmations(sessionId ?? ''),
    queryFn: async () => {
      const response = await visitRepository.get<{
        data: TwoToOneConfirmationDTO[];
      }>(`/visit/care-session/${sessionId}/confirmations`);
      return response.data;
    },
    enabled: !!sessionId
  });

export const useRespondToConfirmation = () => {
  const queryClient = useQueryClient();
  return useMutation<
    TwoToOneConfirmationDTO,
    Error,
    { confirmationId: string; payload: ConfirmationRespondPayload }
  >({
    mutationKey: ['respond-two-to-one-confirmation'],
    mutationFn: async ({ confirmationId, payload }) => {
      const response = await visitRepository.post<{
        data: TwoToOneConfirmationDTO;
      }>(`/visit/care-session/confirmation/${confirmationId}/respond`, payload);
      return response.data.data;
    },
    showToast: true,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: careSessionQueryKey.myConfirmation()
      });
      queryClient.invalidateQueries({
        queryKey: ['care-session-confirmation']
      });
      queryClient.invalidateQueries({
        queryKey: ['care-session-confirmations']
      });
    }
  });
};
