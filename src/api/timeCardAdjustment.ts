import { timeCardAdjustmentRepository } from '@api/repositories/timeCardAdjustment';
import { actionItemQueryKeyMap } from '@features/admin/ActionCenter/api/query-keys';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type {
  CreateClockOutTimeChangePayload,
  CreateTimeCardAdjustmentPayload
} from '@api/types/timeCardAdjustment.dto';

export const timeCardAdjustmentQueryKeys = {
  eligibleShifts: ['time-card-adjustment-eligible-shifts'] as const,
  pendingVisitIds: (visitIds?: string[]) =>
    [
      'time-card-adjustment-pending-visit-ids',
      visitIds?.join(',') ?? 'all'
    ] as const,
  resolve: (token: string) => ['time-card-adjustment-resolve', token] as const
};

export const useGetEligibleShiftsForAdjustment = (enabled = true) =>
  useQuery({
    queryKey: timeCardAdjustmentQueryKeys.eligibleShifts,
    queryFn: async () => {
      const res = await timeCardAdjustmentRepository.getEligibleShifts();
      return res.data ?? [];
    },
    enabled,
    staleTime: 0,
    refetchOnMount: 'always'
  });

export const useGetPendingAdjustmentVisitIds = (
  visitIds?: string[],
  enabled = true,
  requestSource?: 'MANUAL' | 'CLOCK_OUT'
) =>
  useQuery({
    queryKey: [
      ...timeCardAdjustmentQueryKeys.pendingVisitIds(visitIds),
      requestSource ?? 'all'
    ],
    queryFn: async () => {
      const res = await timeCardAdjustmentRepository.getPendingVisitIds(
        visitIds,
        requestSource
      );
      return res.data ?? [];
    },
    enabled,
    staleTime: 0,
    refetchOnMount: 'always'
  });

export const useCreateTimeCardAdjustment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateTimeCardAdjustmentPayload) => {
      const res = await timeCardAdjustmentRepository.create(payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: timeCardAdjustmentQueryKeys.eligibleShifts
      });
      queryClient.invalidateQueries({
        queryKey: ['time-card-adjustment-pending-visit-ids']
      });
    },
    onError: () => {
      queryClient.invalidateQueries({
        queryKey: timeCardAdjustmentQueryKeys.eligibleShifts
      });
      queryClient.invalidateQueries({
        queryKey: ['time-card-adjustment-pending-visit-ids']
      });
    }
  });
};

export const useCreateClockOutTimeChangeRequest = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateClockOutTimeChangePayload) => {
      const res =
        await timeCardAdjustmentRepository.createClockOutTimeChange(payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['time-card-adjustment-pending-visit-ids']
      });
      queryClient.invalidateQueries({
        queryKey: [actionItemQueryKeyMap.list()[0]]
      });
    }
  });
};

export const useApproveClockOutTimeChange = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      approvedEndedAt
    }: {
      id: string;
      approvedEndedAt?: string;
    }) => {
      const res = await timeCardAdjustmentRepository.approveClockOutTimeChange(
        id,
        { approvedEndedAt }
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['time-card-adjustment-pending-visit-ids']
      });
      queryClient.invalidateQueries({
        queryKey: [actionItemQueryKeyMap.list()[0]]
      });
      queryClient.invalidateQueries({ queryKey: ['get-visit'] });
      queryClient.invalidateQueries({ queryKey: ['visits'] });
    }
  });
};

export const useRejectClockOutTimeChange = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      denialReason
    }: {
      id: string;
      denialReason: string;
    }) => {
      const res = await timeCardAdjustmentRepository.rejectClockOutTimeChange(
        id,
        { denialReason }
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['time-card-adjustment-pending-visit-ids']
      });
      queryClient.invalidateQueries({
        queryKey: [actionItemQueryKeyMap.list()[0]]
      });
      queryClient.invalidateQueries({ queryKey: ['get-visit'] });
      queryClient.invalidateQueries({ queryKey: ['visits'] });
    }
  });
};

export const useGetTimeCardAdjustmentResolve = (
  token: string | undefined,
  enabled = true
) =>
  useQuery({
    queryKey: timeCardAdjustmentQueryKeys.resolve(token ?? ''),
    queryFn: async () => {
      const res = await timeCardAdjustmentRepository.getResolveDetails(token!);
      return res.data;
    },
    enabled: Boolean(token) && enabled,
    retry: false
  });

export const useDenyTimeCardAdjustment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      token,
      denialReason
    }: {
      token: string;
      denialReason: string;
    }) => {
      const res = await timeCardAdjustmentRepository.deny(token, denialReason);
      return res.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: timeCardAdjustmentQueryKeys.resolve(variables.token)
      });
      queryClient.invalidateQueries({
        queryKey: ['time-card-adjustment-pending-visit-ids']
      });
    }
  });
};

export const useImplementTimeCardAdjustment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (token: string) => {
      const res = await timeCardAdjustmentRepository.implement(token);
      return res.data;
    },
    onSuccess: (_data, token) => {
      queryClient.invalidateQueries({
        queryKey: timeCardAdjustmentQueryKeys.resolve(token)
      });
      queryClient.invalidateQueries({
        queryKey: ['time-card-adjustment-pending-visit-ids']
      });
    }
  });
};
