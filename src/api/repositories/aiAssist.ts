import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';

import type {
  ClientChecklistJobDTO,
  GenerateClientChecklistPayload,
  GenerateClientChecklistResponse
} from '@api/types/clientChecklistSuggestion.dto';
import type {
  ActivityItemData,
  AiAssistAssignee,
  QueueItem,
  StatsData
} from '@features/admin/AIAssist/types';

export interface AiQueueResponse {
  items: QueueItem[];
  total: number;
  page: number;
  limit: number;
}

export interface AiActivityResponse {
  items: ActivityItemData[];
  total: number;
  page: number;
  limit: number;
}

export interface AiSuggestionDetail extends QueueItem {
  shiftDate?: string | null;
  carePlanVersion?: string | null;
  shiftCarePlanItemId?: string | null;
  shiftDocumentationStatus?: string;
  visitNotes?: string | null;
  suggestedNextStep?: string | null;
  incidentSeverity?: string;
  incidentTypes?: string[];
  targetCarePlanItem?: {
    itemKind: string;
    required: boolean;
    title: string;
    description: string;
    timingContext: string;
  } | null;
  audit?: Record<string, unknown>;
  evidenceSources?: Array<{
    id: string;
    type: string;
    label: string;
    timestamp: string;
    createdBy: string;
    content: string;
    sourceId: string;
    metadata?: string;
  }>;
}

export interface AiQueueParams {
  search?: string;
  status?: string;
  confidence?: string;
  dspId?: string;
  suggestionType?: string;
  severity?: string;
  page?: number;
  limit?: number;
}

const STATUS_TO_API: Record<string, string> = {
  'Awaiting Review': 'AWAITING_REVIEW',
  Unresolved: 'UNRESOLVED',
  'In Review': 'IN_REVIEW',
  Rejected: 'REJECTED'
};

const CONFIDENCE_TO_API: Record<string, string> = {
  High: 'HIGH',
  Medium: 'MEDIUM',
  Low: 'LOW'
};

const INCIDENT_STATUS_TO_API: Record<string, string> = {
  'Awaiting Review': 'AWAITING_REVIEW',
  'In Review': 'IN_REVIEW',
  Reviewed: 'REVIEWED',
  Dismissed: 'DISMISSED'
};

const SEVERITY_TO_API: Record<string, string> = {
  Low: 'LOW',
  Medium: 'MEDIUM',
  High: 'HIGH',
  Critical: 'CRITICAL',
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  CRITICAL: 'CRITICAL'
};

export class AiAssistRepository extends BaseApiClient {
  private readonly basePath = '/ai-assist';

  constructor() {
    super();
  }

  async getStats(): Promise<ResponseData<StatsData>> {
    const response = await this.get<ResponseData<StatsData>>(
      `${this.basePath}/stats`
    );
    return response.data;
  }

  async getActivity(params?: {
    page?: number;
    limit?: number;
  }): Promise<ResponseData<AiActivityResponse>> {
    const response = await this.get<ResponseData<AiActivityResponse>>(
      `${this.basePath}/activity`,
      { params }
    );
    return response.data;
  }

  async getQueue(
    params: AiQueueParams
  ): Promise<ResponseData<AiQueueResponse>> {
    const apiParams: Record<string, string | number> = {
      page: params.page ?? 1,
      limit: params.limit ?? 10
    };
    if (params.search) apiParams.search = params.search;
    if (params.status && params.status !== 'all') {
      apiParams.status =
        STATUS_TO_API[params.status] ??
        INCIDENT_STATUS_TO_API[params.status] ??
        params.status;
    }
    if (params.confidence && params.confidence !== 'all') {
      apiParams.confidence =
        CONFIDENCE_TO_API[params.confidence] ?? params.confidence;
    }
    if (params.dspId && params.dspId !== 'all') {
      apiParams.dspId = params.dspId;
    }
    if (params.suggestionType) {
      apiParams.suggestionType = params.suggestionType;
    }
    if (params.severity && params.severity !== 'all') {
      apiParams.severity = SEVERITY_TO_API[params.severity] ?? params.severity;
    }

    const response = await this.get<ResponseData<AiQueueResponse>>(
      `${this.basePath}/queue`,
      {
        params: apiParams
      }
    );
    return response.data;
  }

  async getSuggestionDetail(
    id: string
  ): Promise<ResponseData<AiSuggestionDetail>> {
    const response = await this.get<ResponseData<AiSuggestionDetail>>(
      `${this.basePath}/suggestions/${id}`
    );
    return response.data;
  }

  async acceptSuggestion(id: string): Promise<ResponseData<unknown>> {
    const response = await this.patch<ResponseData<unknown>>(
      `${this.basePath}/suggestions/${id}/accept`
    );
    return response.data;
  }

  async editAcceptSuggestion(
    id: string,
    editedText: string
  ): Promise<ResponseData<unknown>> {
    const response = await this.patch<ResponseData<unknown>>(
      `${this.basePath}/suggestions/${id}/edit-accept`,
      { editedText }
    );
    return response.data;
  }

  async rejectSuggestion(
    id: string,
    reason?: string
  ): Promise<ResponseData<unknown>> {
    const response = await this.patch<ResponseData<unknown>>(
      `${this.basePath}/suggestions/${id}/reject`,
      {
        reason
      }
    );
    return response.data;
  }

  async escalateSuggestion(id: string): Promise<ResponseData<unknown>> {
    const response = await this.patch<ResponseData<unknown>>(
      `${this.basePath}/suggestions/${id}/escalate`
    );
    return response.data;
  }

  async assignSuggestion(
    id: string,
    assigneeUserId: string
  ): Promise<ResponseData<unknown>> {
    const response = await this.patch<ResponseData<unknown>>(
      `${this.basePath}/suggestions/${id}/assign`,
      { assigneeUserId }
    );
    return response.data;
  }

  async getAssignees(): Promise<ResponseData<AiAssistAssignee[]>> {
    const response = await this.get<ResponseData<AiAssistAssignee[]>>(
      `${this.basePath}/assignees`
    );
    return response.data;
  }

  async generateClientChecklist(
    payload: GenerateClientChecklistPayload
  ): Promise<ResponseData<GenerateClientChecklistResponse>> {
    const response = await this.post<
      ResponseData<GenerateClientChecklistResponse>
    >(`${this.basePath}/client-checklist/generate`, payload, {
      // Server answers within ~25s (inline result or queued job).
      timeout: 55_000
    });
    return response.data;
  }

  async getActiveClientChecklistJobs(): Promise<
    ResponseData<ClientChecklistJobDTO[]>
  > {
    const response = await this.get<ResponseData<ClientChecklistJobDTO[]>>(
      `${this.basePath}/client-checklist/jobs/active`
    );
    return response.data;
  }

  async getClientChecklistJob(
    jobId: string
  ): Promise<ResponseData<ClientChecklistJobDTO>> {
    const response = await this.get<ResponseData<ClientChecklistJobDTO>>(
      `${this.basePath}/client-checklist/jobs/${jobId}`
    );
    return response.data;
  }

  async getLatestClientChecklistJob(
    payload: GenerateClientChecklistPayload
  ): Promise<ResponseData<ClientChecklistJobDTO | null>> {
    const response = await this.get<ResponseData<ClientChecklistJobDTO | null>>(
      `${this.basePath}/client-checklist/jobs/latest`,
      { params: payload }
    );
    return response.data;
  }

  async markClientChecklistJobReviewed(
    jobId: string
  ): Promise<ResponseData<null>> {
    const response = await this.post<ResponseData<null>>(
      `${this.basePath}/client-checklist/jobs/${jobId}/reviewed`
    );
    return response.data;
  }

  async acknowledgeIncident(id: string): Promise<ResponseData<unknown>> {
    const response = await this.patch<ResponseData<unknown>>(
      `${this.basePath}/incidents/${id}/acknowledge`
    );
    return response.data;
  }

  async reviewIncident(id: string): Promise<ResponseData<unknown>> {
    const response = await this.patch<ResponseData<unknown>>(
      `${this.basePath}/incidents/${id}/review`
    );
    return response.data;
  }

  async dismissIncident(
    id: string,
    reason: string
  ): Promise<ResponseData<unknown>> {
    const response = await this.patch<ResponseData<unknown>>(
      `${this.basePath}/incidents/${id}/dismiss`,
      { reason }
    );
    return response.data;
  }
}

export const aiAssistRepository = new AiAssistRepository();
