import { BaseApiClient } from '@api/BaseApiClient';
import { ResponseData } from '@api/types';
import { buildQueryParams } from '@features/admin/LlmUsage/lib/pivot';

import type {
  LlmUsageDashboard,
  LlmUsageDateRange,
  LlmUsageFilterOptions,
  LlmUsageFilters,
  LlmUsageRecordsPage
} from '@features/admin/LlmUsage/types';

const ARRAY_PARAMS_SERIALIZER = { indexes: null } as const;

class LlmUsageRepository extends BaseApiClient {
  async fetchDashboard(filters: LlmUsageFilters): Promise<LlmUsageDashboard> {
    const response = await this.axiosInstance.get<
      ResponseData<LlmUsageDashboard>
    >('/llm-usage/dashboard', {
      params: buildQueryParams(filters),
      paramsSerializer: ARRAY_PARAMS_SERIALIZER
    });
    return response.data.data;
  }

  async fetchRecords(
    filters: LlmUsageFilters,
    page: number,
    limit = 50
  ): Promise<LlmUsageRecordsPage> {
    const response = await this.axiosInstance.get<
      ResponseData<LlmUsageRecordsPage>
    >('/llm-usage/records', {
      params: { ...buildQueryParams(filters, page), limit },
      paramsSerializer: ARRAY_PARAMS_SERIALIZER
    });
    return response.data.data;
  }

  async fetchFilterOptions(
    range: LlmUsageDateRange
  ): Promise<LlmUsageFilterOptions> {
    const response = await this.axiosInstance.get<
      ResponseData<LlmUsageFilterOptions>
    >('/llm-usage/filter-options', {
      params: {
        startDate: range.startDate,
        endDate: range.endDate
      }
    });
    return response.data.data;
  }
}

export const llmUsageRepository = new LlmUsageRepository();
