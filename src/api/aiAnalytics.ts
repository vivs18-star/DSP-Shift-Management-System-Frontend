import { useMutation } from '@api/index';
import { aiAnalyticsRepository } from '@api/repositories/aiAnalytics';

import type {
  AnalyticsChatResponse,
  SendAnalyticsChatBody
} from '@features/ai-analytics/types';

export const useSendAiAnalyticsMessage = () =>
  useMutation({
    mutationFn: (body: SendAnalyticsChatBody) =>
      aiAnalyticsRepository.sendChat(body),
    showToast: false
  });

export const sendAiAnalyticsMessage = (
  body: SendAnalyticsChatBody,
  signal?: AbortSignal
) => aiAnalyticsRepository.sendChat(body, signal);

export const fetchAiAnalyticsSession = (conversationId: string) =>
  aiAnalyticsRepository.fetchSession(conversationId);

export const clearAiAnalyticsSession = () =>
  aiAnalyticsRepository.clearSession();

export const fetchAiAnalyticsSummary = () =>
  aiAnalyticsRepository.fetchSummary();

export type { AnalyticsChatResponse, SendAnalyticsChatBody };
