import { useMemo, useState } from 'react';

import { useAiAuditRuns, useAiAuditTrend } from '@api/aiAudit';
import { ROUTES } from '@constant/routesPath';
import usePermission from '@hooks/usePermission';
import SectionLoader from '@lib/Common/Loader/Spinner';
import { useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import clsx from 'clsx';
import { useNavigate } from 'react-router-dom';

import AiAuditTrendChart from './components/AiAuditTrendChart';
import {
  AiAuditErrorState,
  AiAuditStatusBadge,
  aiAuditButtonClass,
  aiAuditInputClass,
  aiAuditSecondaryButtonClass
} from './components/shared';
import TriggerAiAuditModal from './components/TriggerAiAuditModal';
import {
  fmtCount,
  fmtDateTime,
  fmtDelta,
  fmtPeriodRange,
  fmtRatio
} from './lib/format';
import {
  AI_AUDIT_PERIOD_TYPES,
  AI_AUDIT_PERIOD_TYPE_LABELS,
  AI_AUDIT_RUNS_PAGE_SIZE,
  AI_AUDIT_RUN_STATUSES,
  AI_AUDIT_STATUS_LABELS,
  type AiAuditPeriodType,
  type AiAuditRun,
  type AiAuditRunFilters,
  type AiAuditRunStatus
} from './types';

/** RBAC module the API checks on `/ai-audit` (canView to read, canCreate to trigger). */
export const AI_AUDIT_RBAC_MODULE = 'AI_ASSIST';

const DEFAULT_FILTERS: AiAuditRunFilters = {
  periodType: '',
  status: '',
  from: '',
  to: ''
};

const errorMessage = (error: unknown, fallback: string): string => {
  const msg = (error as AxiosError<{ message?: string }>)?.response?.data
    ?.message;
  return typeof msg === 'string' && msg.trim() ? msg : fallback;
};

export const runDetailPath = (id: string): string =>
  ROUTES.ADMIN_AI_AUDIT_RUN_DETAIL.navigatePath?.(id) ??
  `/admin/ai-audit/${id}`;

const RunRow = ({
  run,
  onOpen
}: {
  run: AiAuditRun;
  onOpen: (id: string) => void;
}) => {
  const summary = run.summary;
  const delta = summary?.accuracyDelta;
  return (
    <tr
      className="cursor-pointer border-b border-aa-card-border transition hover:bg-primary/5"
      onClick={() => onOpen(run.id)}
    >
      <td className="whitespace-nowrap px-4 py-3 font-medium text-foreground">
        {fmtPeriodRange(run.periodStart, run.periodEnd)}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
        {AI_AUDIT_PERIOD_TYPE_LABELS[run.periodType] ?? run.periodType}
      </td>
      <td className="whitespace-nowrap px-4 py-3">
        <AiAuditStatusBadge status={run.status} />
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-foreground">
        {fmtRatio(summary?.overallAccuracy)}
        {delta !== null && delta !== undefined ? (
          <span
            className={clsx(
              'ml-2 text-xs',
              delta > 0 && 'text-emerald-600 dark:text-emerald-400',
              delta < 0 && 'text-red-600 dark:text-red-400',
              delta === 0 && 'text-muted-foreground'
            )}
          >
            {fmtDelta(delta)}
          </span>
        ) : null}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
        {fmtCount(summary?.falsePositives)}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
        {fmtCount(summary?.falseNegatives)}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
        {fmtCount(summary?.totalDecisions)}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
        {summary ? (
          <span>
            {fmtCount(summary.findingCount)}
            {summary.criticalCount > 0 ? (
              <span className="ml-1 text-xs font-semibold text-red-600 dark:text-red-400">
                ({summary.criticalCount} critical)
              </span>
            ) : null}
          </span>
        ) : (
          '—'
        )}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
        {run.trigger === 'MANUAL' ? 'Manual' : 'Scheduled'}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
        {fmtDateTime(run.completedAt ?? run.startedAt)}
      </td>
    </tr>
  );
};

const COLUMNS: Array<{ label: string; align?: 'right' }> = [
  { label: 'Period' },
  { label: 'Type' },
  { label: 'Status' },
  { label: 'Accuracy', align: 'right' },
  { label: 'False +', align: 'right' },
  { label: 'False −', align: 'right' },
  { label: 'AI decisions', align: 'right' },
  { label: 'Findings', align: 'right' },
  { label: 'Trigger' },
  { label: 'Completed' }
];

export function AiAuditRunsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { canCreate } = usePermission(AI_AUDIT_RBAC_MODULE);
  const [filters, setFilters] = useState<AiAuditRunFilters>(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [trendPeriod, setTrendPeriod] = useState<AiAuditPeriodType>('WEEKLY');
  const [isTriggerOpen, setTriggerOpen] = useState(false);

  const runs = useAiAuditRuns(filters, page);
  const trend = useAiAuditTrend(trendPeriod);

  const updateFilters = (patch: Partial<AiAuditRunFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(1);
  };

  const hasFilters = useMemo(
    () =>
      Boolean(
        filters.periodType || filters.status || filters.from || filters.to
      ),
    [filters]
  );

  const total = runs.data?.total ?? 0;
  const limit = runs.data?.limit || AI_AUDIT_RUNS_PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const items = runs.data?.items ?? [];
  const firstShown = total === 0 ? 0 : (page - 1) * limit + 1;
  const lastShown = Math.min(page * limit, total);

  const openRun = (id: string) => navigate(runDetailPath(id));

  return (
    <div className="flex h-full min-h-0 w-full flex-1 flex-col gap-4 overflow-y-auto p-3 sm:p-4 lg:p-5 [&>*]:shrink-0">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-foreground">AI Audit</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Weekly and monthly accuracy of AI suggestions, the documentation
            validation rule and workflow bots, measured against human
            decisions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              void queryClient.invalidateQueries({ queryKey: ['ai-audit'] })
            }
            className={clsx(aiAuditSecondaryButtonClass, 'px-4 py-2 text-sm')}
          >
            Refresh
          </button>
          {canCreate ? (
            <button
              type="button"
              onClick={() => setTriggerOpen(true)}
              className={aiAuditButtonClass}
            >
              Run audit now
            </button>
          ) : null}
        </div>
      </header>

      <AiAuditTrendChart
        title="Overall accuracy trend"
        points={trend.data}
        isLoading={trend.isPending}
        isError={trend.isError}
        actions={
          <div className="flex gap-2" role="group" aria-label="Trend period">
            {AI_AUDIT_PERIOD_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                aria-pressed={trendPeriod === type}
                onClick={() => setTrendPeriod(type)}
                className={clsx(
                  'rounded-full border px-3 py-1 text-xs font-semibold transition',
                  trendPeriod === type
                    ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                    : 'border-aa-card-border bg-background text-foreground hover:border-primary/50 hover:bg-primary/5'
                )}
              >
                {AI_AUDIT_PERIOD_TYPE_LABELS[type]}
              </button>
            ))}
          </div>
        }
      />

      <section className="rounded-xl border border-aa-card-border bg-aa-card px-4 py-4 shadow-[var(--aa-card-shadow)]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            Filters
          </p>
          {hasFilters ? (
            <button
              type="button"
              onClick={() => {
                setFilters(DEFAULT_FILTERS);
                setPage(1);
              }}
              className={aiAuditSecondaryButtonClass}
            >
              Clear filters
            </button>
          ) : null}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="flex flex-col gap-2">
            <span className="text-sm font-medium text-muted-foreground">
              Period type
            </span>
            <select
              value={filters.periodType}
              onChange={(event) =>
                updateFilters({
                  periodType: event.target.value as AiAuditPeriodType | ''
                })
              }
              className={aiAuditInputClass}
            >
              <option value="">All periods</option>
              {AI_AUDIT_PERIOD_TYPES.map((type) => (
                <option key={type} value={type}>
                  {AI_AUDIT_PERIOD_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-2">
            <span className="text-sm font-medium text-muted-foreground">
              Status
            </span>
            <select
              value={filters.status}
              onChange={(event) =>
                updateFilters({
                  status: event.target.value as AiAuditRunStatus | ''
                })
              }
              className={aiAuditInputClass}
            >
              <option value="">All statuses</option>
              {AI_AUDIT_RUN_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {AI_AUDIT_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-2">
            <span className="text-sm font-medium text-muted-foreground">
              Period starts on or after
            </span>
            <input
              type="date"
              value={filters.from}
              max={filters.to || undefined}
              onChange={(event) => updateFilters({ from: event.target.value })}
              className={aiAuditInputClass}
            />
          </label>
          <label className="flex flex-col gap-2">
            <span className="text-sm font-medium text-muted-foreground">
              Period starts before
            </span>
            <input
              type="date"
              value={filters.to}
              min={filters.from || undefined}
              onChange={(event) => updateFilters({ to: event.target.value })}
              className={aiAuditInputClass}
            />
          </label>
        </div>
      </section>

      {runs.isPending ? (
        <SectionLoader className="relative min-h-[30vh]" />
      ) : runs.isError ? (
        <AiAuditErrorState
          message={errorMessage(
            runs.error,
            'Unable to load AI audit runs. Please try again.'
          )}
          onRetry={() => void runs.refetch()}
        />
      ) : (
        <section className="overflow-hidden rounded-xl border border-aa-card-border bg-aa-card shadow-[var(--aa-card-shadow)]">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                Audit runs ({fmtCount(total)})
              </h3>
              <p className="text-xs text-muted-foreground">
                Click a run for per-category metrics and findings.
              </p>
            </div>
            {runs.isFetching ? (
              <span className="text-xs text-muted-foreground">Loading…</span>
            ) : null}
          </div>
          {items.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              {hasFilters
                ? 'No audit runs match the current filters.'
                : 'No AI audits have run yet. Audits run every Monday (weekly) and on the 1st of each month (monthly).'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-aa-card-border bg-aa-table-head">
                    {COLUMNS.map((col) => (
                      <th
                        key={col.label}
                        className={clsx(
                          'whitespace-nowrap px-4 py-3 text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground',
                          col.align === 'right' ? 'text-right' : 'text-left'
                        )}
                      >
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((run) => (
                    <RunRow key={run.id} run={run} onOpen={openRun} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-aa-card-border px-4 py-3">
            <span className="text-xs text-muted-foreground">
              Showing {fmtCount(firstShown)}–{fmtCount(lastShown)} of{' '}
              {fmtCount(total)}
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={page <= 1 || runs.isFetching}
                onClick={() => setPage(page - 1)}
                className={aiAuditSecondaryButtonClass}
              >
                Previous
              </button>
              <span className="text-xs font-medium text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages || runs.isFetching}
                onClick={() => setPage(page + 1)}
                className={aiAuditSecondaryButtonClass}
              >
                Next
              </button>
            </div>
          </div>
        </section>
      )}

      {canCreate ? (
        <TriggerAiAuditModal
          isOpen={isTriggerOpen}
          onClose={() => setTriggerOpen(false)}
          onCompleted={(run) => {
            if (run?.id) openRun(run.id);
          }}
        />
      ) : null}
    </div>
  );
}

export default AiAuditRunsPage;
