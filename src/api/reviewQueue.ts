import { reviewQueueQueryKeyMap } from '@api/common/reviewQueue.queryKey';
import { useMutation, useQuery } from '@api/index';
import { reviewQueueRepository } from '@api/repositories/reviewQueue';
import { useQueryClient } from '@tanstack/react-query';

import type {
  AssignReviewQueueItemPayload,
  ListReviewQueueParams,
  ReviewDecisionPayload,
  ReviewQueueItemDetail,
  ReviewQueueListResponse,
  ReviewQueueUserSummary
} from '@api/types/reviewQueue.dto';

export const useReviewQueue = (params: ListReviewQueueParams, enabled = true) =>
  useQuery<ReviewQueueListResponse>({
    queryKey: reviewQueueQueryKeyMap.list(params),
    queryFn: () => reviewQueueRepository.list(params),
    enabled,
    staleTime: 10_000
  });

export const useReviewQueueItem = (id: string | null, enabled = true) =>
  useQuery<ReviewQueueItemDetail>({
    queryKey: reviewQueueQueryKeyMap.detail(id ?? ''),
    queryFn: () => reviewQueueRepository.getById(id as string),
    enabled: Boolean(id) && enabled,
    staleTime: 10_000
  });

export const useReviewQueueAssignees = (enabled = true) =>
  useQuery<ReviewQueueUserSummary[]>({
    queryKey: reviewQueueQueryKeyMap.assignees(),
    queryFn: () => reviewQueueRepository.getAssignees(),
    enabled,
    staleTime: 60_000
  });

const invalidateReviewQueue = (
  queryClient: ReturnType<typeof useQueryClient>
) => {
  void queryClient.invalidateQueries({
    queryKey: reviewQueueQueryKeyMap.all()
  });
};

type DecisionVariables = { id: string } & ReviewDecisionPayload;

export const useApproveReviewQueueItem = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }: DecisionVariables) =>
      reviewQueueRepository.approve(id, payload),
    // The decision modal shows its own success / error toasts.
    showToast: false,
    onSuccess: () => invalidateReviewQueue(queryClient)
  });
};

export const useRejectReviewQueueItem = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }: DecisionVariables) =>
      reviewQueueRepository.reject(id, payload),
    showToast: false,
    onSuccess: () => invalidateReviewQueue(queryClient)
  });
};

export const useAssignReviewQueueItem = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...payload
    }: { id: string } & AssignReviewQueueItemPayload) =>
      reviewQueueRepository.assign(id, payload),
    showToast: false,
    onSuccess: () => invalidateReviewQueue(queryClient)
  });
};
