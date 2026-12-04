import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';

import type {
  AiAnalyticsSessionResponse,
  AiAnalyticsSummary,
  AnalyticsChatResponse,
  SendAnalyticsChatBody
} from '@features/ai-analytics/types';

class AiAnalyticsRepository extends BaseApiClient {
  async sendChat(
    body: SendAnalyticsChatBody,
    signal?: AbortSignal
  ): Promise<AnalyticsChatResponse> {
    const response = await this.axiosInstance.post<
      ResponseData<AnalyticsChatResponse>
    >('/ai-analytics/chat', body, { signal });
    return response.data.data;
  }

  async fetchSession(
    conversationId: string
  ): Promise<AiAnalyticsSessionResponse> {
    const response = await this.axiosInstance.get<
      ResponseData<AiAnalyticsSessionResponse>
    >('/ai-analytics/session', {
      params: { conversation_id: conversationId }
    });
    const payload = response.data.data;
    return {
      conversation_id: payload?.conversation_id || conversationId,
      messages: Array.isArray(payload?.messages) ? payload.messages : []
    };
  }

  async clearSession(): Promise<void> {
    await this.axiosInstance.delete('/ai-analytics/session');
  }

  async fetchSummary(): Promise<AiAnalyticsSummary> {
    const response = await this.axiosInstance.get<
      ResponseData<AiAnalyticsSummary>
    >('/ai-analytics/summary');
    return response.data.data;
  }
}

export const aiAnalyticsRepository = new AiAnalyticsRepository();
