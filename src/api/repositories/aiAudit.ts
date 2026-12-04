import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';
import { buildRunsQueryParams } from '@features/admin/AiAudit/lib/format';
import { AI_AUDIT_TREND_LIMIT } from '@features/admin/AiAudit/types';

import type {
  AiAuditCategory,
  AiAuditPeriodType,
  AiAuditRunDetail,
  AiAuditRunFilters,
  AiAuditRunsPage,
  AiAuditTrendPoint,
  TriggerAiAuditBody,
  TriggerAiAuditResult
} from '@features/admin/AiAudit/types';

class AiAuditRepository extends BaseApiClient {
  async fetchRuns(
    filters: AiAuditRunFilters,
    page: number
  ): Promise<AiAuditRunsPage> {
    const response = await this.axiosInstance.get<
      ResponseData<AiAuditRunsPage>
    >('/ai-audit/runs', { params: buildRunsQueryParams(filters, page) });
    return response.data.data;
  }

  async fetchRun(id: string): Promise<AiAuditRunDetail> {
    const response = await this.axiosInstance.get<
      ResponseData<AiAuditRunDetail>
    >(`/ai-audit/runs/${encodeURIComponent(id)}`);
    return response.data.data;
  }

  async fetchTrend(
    periodType: AiAuditPeriodType,
    category?: AiAuditCategory,
    limit: number = AI_AUDIT_TREND_LIMIT
  ): Promise<AiAuditTrendPoint[]> {
    const response = await this.axiosInstance.get<
      ResponseData<AiAuditTrendPoint[]>
    >('/ai-audit/trend', {
      params: { periodType, limit, ...(category ? { category } : {}) }
    });
    return response.data.data ?? [];
  }

  async triggerRun(
    body: TriggerAiAuditBody
  ): Promise<ResponseData<TriggerAiAuditResult>> {
    const response = await this.axiosInstance.post<
      ResponseData<TriggerAiAuditResult>
    >('/ai-audit/runs', body);
    return response.data;
  }
}

export const aiAuditRepository = new AiAuditRepository();
