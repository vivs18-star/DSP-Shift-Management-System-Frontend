import { useQuery } from '@api/index';
import { llmUsageRepository } from '@api/repositories/llmUsage';
import {
  LLM_USAGE_MAX_RANGE_DAYS,
  utcRangeDayCount
} from '@features/admin/LlmUsage/lib/dateRange';

import type {
  LlmUsageDashboard,
  LlmUsageFilterOptions,
  LlmUsageFilters,
  LlmUsageRecordsPage
} from '@features/admin/LlmUsage/types';

const filtersEnabled = (filters: LlmUsageFilters): boolean =>
  Boolean(filters.startDate && filters.endDate) &&
  utcRangeDayCount(filters.startDate, filters.endDate) <=
    LLM_USAGE_MAX_RANGE_DAYS;

export const useLlmUsageDashboard = (filters: LlmUsageFilters) =>
  useQuery<LlmUsageDashboard>({
    queryKey: ['llm-usage', 'dashboard', filters],
    queryFn: async () => ({
      data: await llmUsageRepository.fetchDashboard(filters)
    }),
    enabled: filtersEnabled(filters),
    showToast: false
  });

export const useLlmUsageRecords = (filters: LlmUsageFilters, page: number) =>
  useQuery<LlmUsageRecordsPage>({
    queryKey: ['llm-usage', 'records', filters, page],
    queryFn: async () => ({
      data: await llmUsageRepository.fetchRecords(filters, page)
    }),
    enabled: filtersEnabled(filters),
    showToast: false
  });

export const useLlmUsageFilterOptions = (startDate: string, endDate: string) =>
  useQuery<LlmUsageFilterOptions>({
    queryKey: ['llm-usage', 'filter-options', startDate, endDate],
    queryFn: async () => ({
      data: await llmUsageRepository.fetchFilterOptions({ startDate, endDate })
    }),
    enabled: Boolean(startDate && endDate),
    showToast: false
  });

export type {
  LlmUsageDashboard,
  LlmUsageFilterOptions,
  LlmUsageFilters,
  LlmUsageRecordsPage
};
