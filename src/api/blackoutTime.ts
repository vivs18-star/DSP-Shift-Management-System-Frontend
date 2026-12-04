import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { blackoutTimeQueryKeyMap } from './common/blackoutTime.queryKey';
import { blackoutTimeRepository } from './repositories/blackoutTime';

import type { BlackoutTimeWritePayload } from './types/blackoutTime.dto';

export const useBlackoutTimes = (enabled = true) =>
  useQuery({
    queryKey: blackoutTimeQueryKeyMap.list(),
    queryFn: () => blackoutTimeRepository.list(),
    enabled
  });

export const usePendingBlackoutExceptions = (enabled = true) =>
  useQuery({
    queryKey: blackoutTimeQueryKeyMap.pendingExceptions(),
    queryFn: () => blackoutTimeRepository.listPendingExceptions(),
    enabled,
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    // Keep the Pending Exceptions tab current while an admin stays on the page.
    refetchInterval: enabled ? 10_000 : false
  });

export const useCreateBlackoutTime = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: BlackoutTimeWritePayload) =>
      blackoutTimeRepository.create(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: blackoutTimeQueryKeyMap.all });
    }
  });
};

export const useUpdateBlackoutTime = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload
    }: {
      id: string;
      payload: Partial<BlackoutTimeWritePayload>;
    }) => blackoutTimeRepository.update(id, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: blackoutTimeQueryKeyMap.all });
    }
  });
};

export const useDeleteBlackoutTime = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => blackoutTimeRepository.remove(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: blackoutTimeQueryKeyMap.all });
    }
  });
};

export const useApproveBlackoutException = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => blackoutTimeRepository.approveException(id),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: blackoutTimeQueryKeyMap.pendingExceptions()
      });
    }
  });
};

export const useDenyBlackoutException = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, denialReason }: { id: string; denialReason: string }) =>
      blackoutTimeRepository.denyException(id, denialReason),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: blackoutTimeQueryKeyMap.pendingExceptions()
      });
    }
  });
};

export const useRequestBlackoutException = () =>
  useMutation({
    mutationFn: (payload: {
      blackoutId: string;
      clientId: string;
      explanation: string;
    }) => blackoutTimeRepository.requestException(payload)
  });

export const useCheckBlackout = () =>
  useMutation({
    mutationFn: ({ clientId, at }: { clientId: string; at?: string }) =>
      blackoutTimeRepository.check(clientId, at)
  });

/** Backs the approve/deny link emailed to admins. */
export const useBlackoutExceptionResolveDetails = (token?: string) =>
  useQuery({
    queryKey: blackoutTimeQueryKeyMap.resolveException(token ?? 'none'),
    queryFn: () => blackoutTimeRepository.getResolveDetails(token as string),
    enabled: Boolean(token),
    retry: false
  });

export const useApproveBlackoutExceptionByToken = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (token: string) => blackoutTimeRepository.approveByToken(token),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: blackoutTimeQueryKeyMap.all });
    }
  });
};

export const useDenyBlackoutExceptionByToken = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      token,
      denialReason
    }: {
      token: string;
      denialReason: string;
    }) => blackoutTimeRepository.denyByToken(token, denialReason),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: blackoutTimeQueryKeyMap.all });
    }
  });
};
