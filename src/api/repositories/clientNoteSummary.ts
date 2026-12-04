import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';

export type ClientNotePeriod =
  | 'weekly'
  | 'monthly'
  | 'daily'
  | 'shift'
  | 'range';
export type ClientNoteDetail = 'quick' | 'detailed' | 'full';
export type ClientNoteSource =
  | 'shift_notes'
  | 'goal_comments'
  | 'chat_messages';

export interface ClientNotePeriodSummary {
  label: string;
  start: string;
  end: string;
  shift_count: number;
  summary: string;
}

export interface ClientNoteSummaryResult {
  periods: ClientNotePeriodSummary[];
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
    latency_s?: number;
    model?: string;
  };
}

export interface ClientNoteSummaryPayload {
  clientId: string;
  dspIds?: string[];
  startDate: string;
  endDate: string;
  period: ClientNotePeriod;
  detail: ClientNoteDetail;
  sources: ClientNoteSource[];
}

class ClientNoteSummaryRepository extends BaseApiClient {
  private readonly basePath = '/ai-assist/client-note-summary';

  async summarizeNotes(
    payload: ClientNoteSummaryPayload
  ): Promise<ResponseData<ClientNoteSummaryResult>> {
    const response = await this.post<ResponseData<ClientNoteSummaryResult>>(
      `${this.basePath}/notes`,
      payload,
      { timeout: 120_000 }
    );
    return response.data;
  }
}

export const clientNoteSummaryRepository = new ClientNoteSummaryRepository();
