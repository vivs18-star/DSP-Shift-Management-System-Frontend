import { aiAssistQueryKeyMap } from '@api/common/aiAssist.queryKey';
import { useMutation, useQuery } from '@api/index';
import {
  aiAssistRepository,
  type AiQueueParams
} from '@api/repositories/aiAssist';
import { useQueryClient } from '@tanstack/react-query';

import type {
  ClientChecklistJobDTO,
  ClientChecklistJobStatus,
  GenerateClientChecklistPayload
} from '@api/types/clientChecklistSuggestion.dto';
import type {
  ActivityItemData,
  AiAssistAssignee,
  QueueItem,
  StatsData
} from '@features/admin/AIAssist/types';

export const useAiAssistStats = () =>
  useQuery<StatsData>({
    queryKey: aiAssistQueryKeyMap.stats(),
    queryFn: () => aiAssistRepository.getStats(),
    staleTime: 30_000
  });

export const useAiAssistActivity = (page = 1, limit = 10) =>
  useQuery<{ items: ActivityItemData[]; total: number }>({
    queryKey: aiAssistQueryKeyMap.activity(page, limit),
    queryFn: () => aiAssistRepository.getActivity({ page, limit }),
    staleTime: 30_000
  });

export const useAiAssistQueue = (params: AiQueueParams) =>
  useQuery<{ items: QueueItem[]; total: number }>({
    queryKey: aiAssistQueryKeyMap.queue(params),
    queryFn: () => aiAssistRepository.getQueue(params),
    staleTime: 10_000
  });

export const useAiSuggestionDetail = (id: string | null, enabled = true) =>
  useQuery({
    queryKey: aiAssistQueryKeyMap.detail(id ?? ''),
    queryFn: () => aiAssistRepository.getSuggestionDetail(id!),
    enabled: Boolean(id) && enabled,
    staleTime: 10_000
  });

const invalidateAiAssist = (queryClient: ReturnType<typeof useQueryClient>) => {
  void queryClient.invalidateQueries({ queryKey: ['ai-assist'] });
};

export const useAcceptAiSuggestion = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => aiAssistRepository.acceptSuggestion(id),
    onSuccess: () => invalidateAiAssist(queryClient)
  });
};

export const useEditAcceptAiSuggestion = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, editedText }: { id: string; editedText: string }) =>
      aiAssistRepository.editAcceptSuggestion(id, editedText),
    onSuccess: () => invalidateAiAssist(queryClient)
  });
};

export const useRejectAiSuggestion = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      aiAssistRepository.rejectSuggestion(id, reason),
    onSuccess: () => invalidateAiAssist(queryClient)
  });
};

export const useEscalateAiSuggestion = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => aiAssistRepository.escalateSuggestion(id),
    onSuccess: () => invalidateAiAssist(queryClient)
  });
};

export const useAssignAiSuggestion = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      assigneeUserId
    }: {
      id: string;
      assigneeUserId: string;
    }) => aiAssistRepository.assignSuggestion(id, assigneeUserId),
    onSuccess: () => invalidateAiAssist(queryClient)
  });
};

export const useAiAssistAssignees = () =>
  useQuery<AiAssistAssignee[]>({
    queryKey: aiAssistQueryKeyMap.assignees(),
    queryFn: () => aiAssistRepository.getAssignees(),
    staleTime: 60_000
  });

export const CLIENT_CHECKLIST_JOB_POLL_MS = 3_000;

const ACTIVE_CHECKLIST_JOB_STATUSES = new Set<ClientChecklistJobStatus>([
  'queued',
  'extracting',
  'generating'
]);

export const isClientChecklistJobActive = (
  job: Pick<ClientChecklistJobDTO, 'status'> | null | undefined
): boolean => Boolean(job && ACTIVE_CHECKLIST_JOB_STATUSES.has(job.status));

export const useGenerateClientChecklist = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['ai-assist', 'client-checklist', 'generate'],
    mutationFn: (payload: GenerateClientChecklistPayload) =>
      aiAssistRepository.generateClientChecklist(payload),
    showToast: false,
    onSuccess: (response) => {
      const job = response.data.job;
      queryClient.setQueryData(aiAssistQueryKeyMap.checklistJob(job.id), job);
      void queryClient.invalidateQueries({
        queryKey: aiAssistQueryKeyMap.checklistJobs()
      });
    }
  });
};

/** Polls only while the job is still running. */
export const useClientChecklistJob = (jobId: string | null) =>
  useQuery<ClientChecklistJobDTO>({
    queryKey: aiAssistQueryKeyMap.checklistJob(jobId ?? ''),
    queryFn: () => aiAssistRepository.getClientChecklistJob(jobId as string),
    enabled: Boolean(jobId),
    refetchOnWindowFocus: false,
    refetchInterval: (query) =>
      isClientChecklistJobActive(query.state.data)
        ? CLIENT_CHECKLIST_JOB_POLL_MS
        : false
  });

export const useLatestClientChecklistJob = (
  clientId: string,
  fileId: string,
  enabled: boolean
) =>
  useQuery<ClientChecklistJobDTO | null>({
    queryKey: aiAssistQueryKeyMap.checklistJobLatest(clientId, fileId),
    queryFn: () =>
      aiAssistRepository.getLatestClientChecklistJob({ clientId, fileId }),
    enabled: enabled && Boolean(clientId && fileId),
    refetchOnWindowFocus: false,
    staleTime: 0
  });

/** Tray list; polls only while at least one job is running. */
export const useActiveClientChecklistJobs = (enabled: boolean) =>
  useQuery<ClientChecklistJobDTO[]>({
    queryKey: aiAssistQueryKeyMap.checklistJobsActive(),
    queryFn: () => aiAssistRepository.getActiveClientChecklistJobs(),
    enabled,
    refetchInterval: (query) =>
      query.state.data?.some(isClientChecklistJobActive)
        ? CLIENT_CHECKLIST_JOB_POLL_MS
        : false
  });

export const useMarkClientChecklistJobReviewed = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (jobId: string) =>
      aiAssistRepository.markClientChecklistJobReviewed(jobId),
    showToast: false,
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: aiAssistQueryKeyMap.checklistJobsActive()
      })
  });
};

export const useAcknowledgeIncident = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => aiAssistRepository.acknowledgeIncident(id),
    onSuccess: () => invalidateAiAssist(queryClient)
  });
};

export const useReviewIncident = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => aiAssistRepository.reviewIncident(id),
    onSuccess: () => invalidateAiAssist(queryClient)
  });
};

export const useDismissIncident = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      aiAssistRepository.dismissIncident(id, reason),
    onSuccess: () => invalidateAiAssist(queryClient)
  });
};
