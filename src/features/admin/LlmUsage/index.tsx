import { useCallback, useMemo, useState } from 'react';

import { useLlmUsageDashboard, useLlmUsageFilterOptions } from '@api/llmUsage';
import SectionLoader from '@lib/Common/Loader/Spinner';
import { useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import clsx from 'clsx';

import KpiRow from './components/KpiRow';
import LlmUsageFilterBar from './components/LlmUsageFilterBar';
import FeaturesTab from './components/tabs/FeaturesTab';
import ModelsTab from './components/tabs/ModelsTab';
import OverviewTab from './components/tabs/OverviewTab';
import RawTab from './components/tabs/RawTab';
import ReliabilityTab from './components/tabs/ReliabilityTab';
import UsersTab from './components/tabs/UsersTab';
import { LLM_USAGE_MAX_RANGE_DAYS, utcRangeDayCount } from './lib/dateRange';

import type { LlmUsageFilters } from './types';

type TabId =
  | 'overview'
  | 'features'
  | 'users'
  | 'models'
  | 'reliability'
  | 'raw';

const TABS: Array<{ id: TabId; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'features', label: 'Features' },
  { id: 'users', label: 'Users' },
  { id: 'models', label: 'Models & cost' },
  { id: 'reliability', label: 'Reliability' },
  { id: 'raw', label: 'Raw records' }
];

const toUtcDateString = (date: Date): string => date.toISOString().slice(0, 10);

const createDefaultFilters = (): LlmUsageFilters => {
  const today = new Date();
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - 7);
  return {
    startDate: toUtcDateString(start),
    endDate: toUtcDateString(today),
    featureArea: [],
    feature: [],
    model: [],
    status: [],
    userId: []
  };
};

const hasArrayFilters = (filters: LlmUsageFilters): boolean =>
  filters.featureArea.length > 0 ||
  filters.feature.length > 0 ||
  filters.model.length > 0 ||
  filters.status.length > 0 ||
  filters.userId.length > 0;

export function LlmUsageDashboardPage() {
  const [filters, setFilters] = useState<LlmUsageFilters>(createDefaultFilters);
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [recordsPage, setRecordsPage] = useState(1);
  const queryClient = useQueryClient();

  const dashboard = useLlmUsageDashboard(filters);
  const filterOptions = useLlmUsageFilterOptions(
    filters.startDate,
    filters.endDate
  );

  const handleFiltersChange = useCallback((next: LlmUsageFilters) => {
    setFilters(next);
    setRecordsPage(1);
  }, []);

  const handleRefresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['llm-usage'] });
  }, [queryClient]);

  const rangeDays = utcRangeDayCount(filters.startDate, filters.endDate);
  const rangeTooWide = rangeDays > LLM_USAGE_MAX_RANGE_DAYS;

  const loadErrorMessage = useMemo(() => {
    if (!dashboard.isError) return null;
    const err = dashboard.error as AxiosError<{ message?: string }>;
    const msg = err.response?.data?.message;
    return typeof msg === 'string' && msg.trim()
      ? msg
      : 'Unable to load LLM usage. Please try again.';
  }, [dashboard.error, dashboard.isError]);

  const data = dashboard.data;
  // Spec: calls===0 with no array filters → date-range message; with filters → filtered message.
  const emptyMessage = hasArrayFilters(filters)
    ? 'No calls match the current filters.'
    : 'No LLM usage recorded in this date range.';

  return (
    <div className="flex h-full min-h-0 w-full flex-1 flex-col gap-4 overflow-y-auto p-3 sm:p-4 lg:p-5 [&>*]:shrink-0">
      <header>
        <h1 className="text-lg font-bold text-foreground">LLM Usage</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          LLM calls, tokens, estimated cost, and reliability for your
          organization.
        </p>
      </header>

      <LlmUsageFilterBar
        filters={filters}
        onFiltersChange={handleFiltersChange}
        options={filterOptions.data}
        isOptionsLoading={filterOptions.isPending}
        onRefresh={handleRefresh}
      />

      {rangeTooWide ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-10 text-center shadow-[var(--aa-card-shadow)] dark:border-red-900/50 dark:bg-red-950/30">
          <p className="text-sm font-medium text-red-800 dark:text-red-200">
            This date range is {rangeDays} days. The API allows at most{' '}
            {LLM_USAGE_MAX_RANGE_DAYS} days per request.
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Narrow the start or end date (for example the default last 7 days)
            to load usage again.
          </p>
        </div>
      ) : dashboard.isPending ? (
        <SectionLoader className="relative min-h-[40vh]" />
      ) : dashboard.isError ? (
        <div className="rounded-xl border border-aa-card-border bg-aa-card px-5 py-10 text-center shadow-[var(--aa-card-shadow)]">
          <p className="text-sm text-muted-foreground">{loadErrorMessage}</p>
          <button
            type="button"
            onClick={() => void dashboard.refetch()}
            className="mt-4 inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
          >
            Retry
          </button>
        </div>
      ) : !data ? (
        <SectionLoader className="relative min-h-[40vh]" />
      ) : (
        <>
          <KpiRow kpis={data.kpis} />

          <div
            role="tablist"
            aria-label="LLM usage sections"
            className="flex flex-wrap gap-2"
          >
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={clsx(
                  'rounded-full border px-3 py-1.5 text-xs font-semibold transition',
                  activeTab === tab.id
                    ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                    : 'border-aa-card-border bg-background text-foreground hover:border-primary/50 hover:bg-primary/5'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'overview' ? (
            <OverviewTab dashboard={data} emptyMessage={emptyMessage} />
          ) : null}
          {activeTab === 'features' ? (
            <FeaturesTab dashboard={data} emptyMessage={emptyMessage} />
          ) : null}
          {activeTab === 'users' ? (
            <UsersTab dashboard={data} emptyMessage={emptyMessage} />
          ) : null}
          {activeTab === 'models' ? (
            <ModelsTab dashboard={data} emptyMessage={emptyMessage} />
          ) : null}
          {activeTab === 'reliability' ? (
            <ReliabilityTab
              reliability={data.reliability}
              emptyMessage={emptyMessage}
            />
          ) : null}
          {activeTab === 'raw' ? (
            <RawTab
              filters={filters}
              page={recordsPage}
              onPageChange={setRecordsPage}
              emptyMessage={emptyMessage}
            />
          ) : null}
        </>
      )}
    </div>
  );
}

export default LlmUsageDashboardPage;
