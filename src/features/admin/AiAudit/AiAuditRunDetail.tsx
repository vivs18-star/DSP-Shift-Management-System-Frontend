import { useMemo, useState } from 'react';

import { useAiAuditRun, useAiAuditTrend } from '@api/aiAudit';
import { ROUTES } from '@constant/routesPath';
import SectionLoader from '@lib/Common/Loader/Spinner';
import { AxiosError } from 'axios';
import clsx from 'clsx';
import { Link, useParams } from 'react-router-dom';

import AiAuditTrendChart from './components/AiAuditTrendChart';
import {
  AiAuditErrorState,
  AiAuditKpiCard,
  AiAuditSeverityBadge,
  AiAuditStatusBadge,
  aiAuditInputClass
} from './components/shared';
import {
  categoryLabel,
  collectFindings,
  fmtCount,
  fmtDateTime,
  fmtDelta,
  fmtPeriodRange,
  fmtRatio
} from './lib/format';
import {
  AI_AUDIT_CATEGORIES,
  AI_AUDIT_PERIOD_TYPE_LABELS,
  type AiAuditCategory,
  type AiAuditResult
} from './types';

const deltaTone = (delta: number | null | undefined) =>
  delta === null || delta === undefined || delta === 0
    ? 'default'
    : delta > 0
      ? 'good'
      : 'bad';

const BREAKDOWN_COLUMNS: Array<{ label: string; title?: string }> = [
  { label: 'Category' },
  { label: 'Decisions', title: 'AI decisions in the period' },
  { label: 'Reviewed', title: 'Decisions a human gave a verdict on' },
  { label: 'Pending', title: 'Decisions still awaiting review' },
  { label: 'Accuracy' },
  { label: 'Δ vs prev.', title: 'Change in accuracy versus the previous run' },
  { label: 'Precision' },
  { label: 'Recall' },
  { label: 'F1' },
  { label: 'TP', title: 'True positives' },
  { label: 'FP', title: 'False positives' },
  { label: 'TN', title: 'True negatives' },
  { label: 'FN', title: 'False negatives' },
  { label: 'FP rate', title: 'False positive rate' },
  { label: 'FN rate', title: 'False negative rate' },
  { label: 'Edit rate', title: 'Accepted only after a human edit' },
  { label: 'Coverage', title: 'Share of decisions reviewed by a human' },
  { label: 'Errors' },
  { label: 'Error rate' }
];

const cellClass = 'whitespace-nowrap px-3 py-3 text-right tabular-nums';

const BreakdownRow = ({ result }: { result: AiAuditResult }) => {
  const delta = result.accuracyDelta;
  return (
    <tr className="border-b border-aa-card-border">
      <td className="whitespace-nowrap px-3 py-3 text-left font-medium text-foreground">
        {categoryLabel(result.category)}
      </td>
      <td className={cellClass}>{fmtCount(result.totalDecisions)}</td>
      <td className={cellClass}>{fmtCount(result.reviewed)}</td>
      <td className={cellClass}>{fmtCount(result.pending)}</td>
      <td className={clsx(cellClass, 'font-semibold text-foreground')}>
        {fmtRatio(result.accuracy)}
      </td>
      <td
        className={clsx(
          cellClass,
          deltaTone(delta) === 'good' && 'text-emerald-600 dark:text-emerald-400',
          deltaTone(delta) === 'bad' && 'text-red-600 dark:text-red-400'
        )}
      >
        {fmtDelta(delta)}
      </td>
      <td className={cellClass}>{fmtRatio(result.precision)}</td>
      <td className={cellClass}>{fmtRatio(result.recall)}</td>
      <td className={cellClass}>{fmtRatio(result.f1Score)}</td>
      <td className={cellClass}>{fmtCount(result.truePositives)}</td>
      <td className={cellClass}>{fmtCount(result.falsePositives)}</td>
      <td className={cellClass}>{fmtCount(result.trueNegatives)}</td>
      <td className={cellClass}>{fmtCount(result.falseNegatives)}</td>
      <td className={cellClass}>{fmtRatio(result.falsePositiveRate)}</td>
      <td className={cellClass}>{fmtRatio(result.falseNegativeRate)}</td>
      <td className={cellClass}>{fmtRatio(result.editRate)}</td>
      <td className={cellClass}>{fmtRatio(result.reviewCoverage)}</td>
      <td className={cellClass}>{fmtCount(result.errors)}</td>
      <td className={cellClass}>{fmtRatio(result.errorRate)}</td>
    </tr>
  );
};

export function AiAuditRunDetailPage() {
  const { id } = useParams<{ id: string }>();
  const run = useAiAuditRun(id);
  const periodType = run.data?.periodType ?? 'WEEKLY';
  const [trendCategory, setTrendCategory] = useState<AiAuditCategory | ''>(
    ''
  );
  const trend = useAiAuditTrend(periodType, trendCategory || undefined);

  const results = useMemo(() => run.data?.results ?? [], [run.data?.results]);
  const findings = useMemo(() => collectFindings(results), [results]);

  const backLink = (
    <Link
      to={ROUTES.ADMIN_AI_AUDIT.path}
      className="text-sm font-semibold text-primary hover:underline"
    >
      ← All audit runs
    </Link>
  );

  if (run.isPending) {
    return (
      <div className="flex h-full min-h-0 w-full flex-1 flex-col gap-4 p-3 sm:p-4 lg:p-5">
        {backLink}
        <SectionLoader className="relative min-h-[40vh]" />
      </div>
    );
  }

  if (run.isError || !run.data) {
    const status = (run.error as AxiosError | null)?.response?.status;
    return (
      <div className="flex h-full min-h-0 w-full flex-1 flex-col gap-4 p-3 sm:p-4 lg:p-5">
        {backLink}
        <AiAuditErrorState
          message={
            status === 404
              ? 'This audit run was not found.'
              : 'Unable to load this audit run. Please try again.'
          }
          onRetry={() => void run.refetch()}
        />
      </div>
    );
  }

  const data = run.data;
  const summary = data.summary;

  return (
    <div className="flex h-full min-h-0 w-full flex-1 flex-col gap-4 overflow-y-auto p-3 sm:p-4 lg:p-5 [&>*]:shrink-0">
      {backLink}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-foreground">
            {AI_AUDIT_PERIOD_TYPE_LABELS[data.periodType] ?? data.periodType}{' '}
            AI audit · {fmtPeriodRange(data.periodStart, data.periodEnd)}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {data.trigger === 'MANUAL' ? 'Run manually' : 'Scheduled run'}
            {data.completedAt
              ? ` · completed ${fmtDateTime(data.completedAt)}`
              : data.startedAt
                ? ` · started ${fmtDateTime(data.startedAt)}`
                : ''}
            {data.attempts && data.attempts > 1
              ? ` · ${data.attempts} attempts`
              : ''}
          </p>
        </div>
        <AiAuditStatusBadge status={data.status} />
      </header>

      {data.status === 'FAILED' ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200">
          This audit failed
          {data.errorMessage ? `: ${data.errorMessage}` : '.'} Run it again
          from the audit list with “Re-run” ticked.
        </div>
      ) : null}
      {data.status === 'RUNNING' ? (
        <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-200">
          This audit is still running. Refresh in a moment for results.
        </div>
      ) : null}

      {summary ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          <AiAuditKpiCard
            label="Overall accuracy"
            value={fmtRatio(summary.overallAccuracy)}
            hint={
              summary.accuracyDelta !== null &&
              summary.accuracyDelta !== undefined
                ? `${fmtDelta(summary.accuracyDelta)} vs previous`
                : undefined
            }
            tone={deltaTone(summary.accuracyDelta)}
          />
          <AiAuditKpiCard
            label="False positives"
            value={fmtCount(summary.falsePositives)}
          />
          <AiAuditKpiCard
            label="False negatives"
            value={fmtCount(summary.falseNegatives)}
          />
          <AiAuditKpiCard
            label="AI decisions"
            value={fmtCount(summary.totalDecisions)}
            hint={`${fmtCount(summary.reviewed)} reviewed · ${fmtCount(summary.pending)} pending`}
          />
          <AiAuditKpiCard
            label="Bot / AI errors"
            value={fmtCount(summary.errors)}
          />
          <AiAuditKpiCard
            label="Findings"
            value={fmtCount(summary.findingCount)}
            hint={`${fmtCount(summary.criticalCount)} critical · ${fmtCount(summary.warningCount)} warning`}
            tone={summary.criticalCount > 0 ? 'bad' : 'default'}
          />
        </div>
      ) : null}

      <AiAuditTrendChart
        title={`${AI_AUDIT_PERIOD_TYPE_LABELS[periodType] ?? periodType} accuracy trend`}
        points={trend.data}
        isLoading={trend.isPending}
        isError={trend.isError}
        actions={
          <select
            aria-label="Trend category"
            value={trendCategory}
            onChange={(event) =>
              setTrendCategory(event.target.value as AiAuditCategory | '')
            }
            className={clsx(aiAuditInputClass, 'h-9 w-auto min-w-[14rem]')}
          >
            <option value="">All categories (overall)</option>
            {AI_AUDIT_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {categoryLabel(category)}
              </option>
            ))}
          </select>
        }
      />

      <section className="overflow-hidden rounded-xl border border-aa-card-border bg-aa-card shadow-[var(--aa-card-shadow)]">
        <div className="px-4 py-3">
          <h3 className="text-sm font-semibold text-foreground">
            Per-category breakdown
          </h3>
          <p className="text-xs text-muted-foreground">
            “—” means the metric cannot be measured for that category (for
            example, workflow bots have no human verdict, so only their error
            rate is reported).
          </p>
        </div>
        {results.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            No category results for this run.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-y border-aa-card-border bg-aa-table-head">
                  {BREAKDOWN_COLUMNS.map((col, index) => (
                    <th
                      key={col.label}
                      title={col.title}
                      className={clsx(
                        'whitespace-nowrap px-3 py-3 text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground',
                        index === 0 ? 'text-left' : 'text-right'
                      )}
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {results.map((result) => (
                  <BreakdownRow
                    key={result.id ?? result.category}
                    result={result}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-aa-card-border bg-aa-card px-4 py-4 shadow-[var(--aa-card-shadow)]">
        <h3 className="mb-3 text-sm font-semibold text-foreground">
          Areas to improve
        </h3>
        {findings.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No findings for this run.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {findings.map((finding, index) => (
              <li
                key={`${finding.category}-${finding.code}-${index}`}
                className="flex items-start gap-3 rounded-lg border border-aa-card-border bg-background px-3 py-2"
              >
                <AiAuditSeverityBadge severity={finding.severity} />
                <span className="text-sm text-foreground">
                  {finding.message}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default AiAuditRunDetailPage;
