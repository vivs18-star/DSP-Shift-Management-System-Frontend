import { useMutation, useQuery } from '@api/index';
import { aiAuditRepository } from '@api/repositories/aiAudit';
import { useQueryClient } from '@tanstack/react-query';

import type {
  AiAuditCategory,
  AiAuditPeriodType,
  AiAuditRunDetail,
  AiAuditRunFilters,
  AiAuditRunsPage,
  AiAuditTrendPoint,
  TriggerAiAuditBody
} from '@features/admin/AiAudit/types';

export const AI_AUDIT_QUERY_KEY = 'ai-audit';

export const useAiAuditRuns = (filters: AiAuditRunFilters, page: number) =>
  useQuery<AiAuditRunsPage>({
    queryKey: [AI_AUDIT_QUERY_KEY, 'runs', filters, page],
    queryFn: async () => ({
      data: await aiAuditRepository.fetchRuns(filters, page)
    }),
    showToast: false
  });

export const useAiAuditRun = (id: string | undefined) =>
  useQuery<AiAuditRunDetail>({
    queryKey: [AI_AUDIT_QUERY_KEY, 'run', id],
    queryFn: async () => ({
      data: await aiAuditRepository.fetchRun(id as string)
    }),
    enabled: Boolean(id),
    showToast: false
  });

export const useAiAuditTrend = (
  periodType: AiAuditPeriodType,
  category?: AiAuditCategory
) =>
  useQuery<AiAuditTrendPoint[]>({
    queryKey: [AI_AUDIT_QUERY_KEY, 'trend', periodType, category ?? 'ALL'],
    queryFn: async () => ({
      data: await aiAuditRepository.fetchTrend(periodType, category)
    }),
    showToast: false
  });

/** Runs an audit now; success / error toasts come from the API message. */
export const useTriggerAiAudit = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: TriggerAiAuditBody) =>
      aiAuditRepository.triggerRun(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [AI_AUDIT_QUERY_KEY] });
    }
  });
};
