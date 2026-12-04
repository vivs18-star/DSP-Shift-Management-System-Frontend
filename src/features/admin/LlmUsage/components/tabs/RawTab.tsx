import { Fragment, useState } from 'react';

import { useLlmUsageRecords } from '@api/llmUsage';
import SectionLoader from '@lib/Common/Loader/Spinner';

import {
  fmtCost,
  fmtDateTimeParts,
  fmtInt,
  fmtMs,
  shortModelName
} from '../../lib/format';
import {
  LLM_USAGE_RECORDS_PAGE_SIZE,
  type LlmUsageFilters,
  type LlmUsageRecordRow
} from '../../types';

const COLUMNS: { label: string; align: 'left' | 'right' }[] = [
  { label: 'Time (UTC)', align: 'left' },
  { label: 'User', align: 'left' },
  { label: 'Feature', align: 'left' },
  { label: 'Model', align: 'left' },
  { label: 'Status', align: 'left' },
  { label: 'Tokens', align: 'right' },
  { label: 'Duration', align: 'right' },
  { label: 'Est. cost', align: 'right' }
];

const STATUS_PILL_CLASSES: Record<string, string> = {
  success:
    'bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-400',
  failure: 'bg-red-500/10 text-red-700 ring-red-500/20 dark:text-red-400',
  timeout:
    'bg-amber-500/10 text-amber-700 ring-amber-500/20 dark:text-amber-400'
};

const StatusPill = ({ status }: { status: string }) => (
  <span
    className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ring-1 ring-inset ${
      STATUS_PILL_CLASSES[status] ??
      'bg-muted text-muted-foreground ring-aa-card-border'
    }`}
  >
    {status}
  </span>
);

const CopyableId = ({
  label,
  value
}: {
  label: string;
  value: string | null;
}) => {
  const [copied, setCopied] = useState(false);

  const copy = () => {
    if (!value) return;
    void navigator.clipboard?.writeText(value).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-1 flex items-center gap-2">
        <span
          className="truncate font-mono text-xs text-foreground"
          title={value ?? undefined}
        >
          {value ?? '—'}
        </span>
        {value ? (
          <button
            type="button"
            onClick={copy}
            className="shrink-0 rounded border border-aa-card-border px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground transition hover:border-primary/50 hover:text-foreground"
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        ) : null}
      </dd>
    </div>
  );
};

const RecordDetail = ({ row }: { row: LlmUsageRecordRow }) => (
  <dl className="grid gap-4 px-6 py-4 sm:grid-cols-2 lg:grid-cols-4">
    <div>
      <dt className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
        Error category
      </dt>
      <dd className="mt-1 text-xs text-foreground">
        {row.errorCategory ?? '—'}
      </dd>
    </div>
    <div>
      <dt className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
        Full model ID
      </dt>
      <dd className="mt-1 break-all font-mono text-xs text-foreground">
        {row.modelId}
      </dd>
    </div>
    <CopyableId label="Correlation ID" value={row.correlationId} />
    <CopyableId label="Record ID" value={row.id} />
  </dl>
);

const RecordRow = ({
  row,
  expanded,
  onToggle
}: {
  row: LlmUsageRecordRow;
  expanded: boolean;
  onToggle: () => void;
}) => {
  const { date, time } = fmtDateTimeParts(row.requestedAt);
  return (
    <Fragment>
      <tr
        onClick={onToggle}
        aria-expanded={expanded}
        className={`cursor-pointer border-b border-aa-card-border transition-colors hover:bg-primary/5 ${
          expanded ? 'bg-primary/5' : ''
        }`}
      >
        <td className="whitespace-nowrap px-4 py-3">
          <div className="flex items-center gap-2">
            <span
              aria-hidden
              className={`text-[10px] text-muted-foreground transition-transform ${
                expanded ? 'rotate-90' : ''
              }`}
            >
              ▶
            </span>
            <div>
              <div className="font-semibold text-foreground">{time}</div>
              <div className="text-xs text-muted-foreground">{date}</div>
            </div>
          </div>
        </td>
        <td
          className="max-w-[160px] truncate px-4 py-3 text-foreground"
          title={row.userLabel}
        >
          {row.userLabel}
        </td>
        <td className="max-w-[220px] px-4 py-3">
          <div
            className="truncate font-medium text-foreground"
            title={row.featureLabel}
          >
            {row.featureLabel}
          </div>
          <div className="truncate text-xs text-muted-foreground">
            {row.featureArea}
          </div>
        </td>
        <td className="max-w-[200px] px-4 py-3">
          <div
            className="truncate font-medium text-foreground"
            title={row.modelId}
          >
            {shortModelName(row.modelId)}
          </div>
          <div className="truncate text-xs text-muted-foreground">
            {row.provider}
          </div>
        </td>
        <td className="whitespace-nowrap px-4 py-3">
          <StatusPill status={row.requestStatus} />
        </td>
        <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
          <div className="font-semibold text-foreground">
            {fmtInt(row.totalTokens)}
          </div>
          <div className="text-xs text-muted-foreground">
            {fmtInt(row.inputTokens)} in · {fmtInt(row.outputTokens)} out
          </div>
        </td>
        <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-foreground">
          {fmtMs(row.durationMs)}
        </td>
        <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-foreground">
          {row.estimatedTotalCost == null ? (
            <span className="text-xs text-muted-foreground">no pricing</span>
          ) : (
            fmtCost(row.estimatedTotalCost)
          )}
        </td>
      </tr>
      {expanded ? (
        <tr className="border-b border-aa-card-border bg-muted/30">
          <td colSpan={COLUMNS.length}>
            <RecordDetail row={row} />
          </td>
        </tr>
      ) : null}
    </Fragment>
  );
};

const pagerButtonClass =
  'rounded-lg border border-aa-card-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-primary/50 hover:bg-primary/5 disabled:cursor-not-allowed disabled:opacity-50';

export const RawTab = ({
  filters,
  page,
  onPageChange,
  emptyMessage
}: {
  filters: LlmUsageFilters;
  page: number;
  onPageChange: (page: number) => void;
  emptyMessage: string;
}) => {
  const { data, isPending, isError, refetch, isFetching } = useLlmUsageRecords(
    filters,
    page
  );
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (isPending) {
    return <SectionLoader className="relative min-h-[30vh]" />;
  }

  if (isError) {
    return (
      <div className="rounded-xl border border-aa-card-border bg-aa-card px-5 py-10 text-center shadow-[var(--aa-card-shadow)]">
        <p className="text-sm text-muted-foreground">
          Unable to load LLM usage records. Please try again.
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-4 inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
        >
          Retry
        </button>
      </div>
    );
  }

  const total = data?.total ?? 0;
  const totalPages = Math.max(
    1,
    Math.ceil(total / LLM_USAGE_RECORDS_PAGE_SIZE)
  );
  const items = data?.items ?? [];
  const firstShown =
    total === 0 ? 0 : (page - 1) * LLM_USAGE_RECORDS_PAGE_SIZE + 1;
  const lastShown = Math.min(page * LLM_USAGE_RECORDS_PAGE_SIZE, total);

  const goToPage = (next: number) => {
    setExpandedId(null);
    onPageChange(next);
  };

  return (
    <section className="overflow-hidden rounded-xl border border-aa-card-border bg-aa-card shadow-[var(--aa-card-shadow)]">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            Raw records ({fmtInt(total)})
          </h3>
          <p className="text-xs text-muted-foreground">
            Click a row for error category and IDs.
          </p>
        </div>
        {isFetching ? (
          <span className="text-xs text-muted-foreground">Loading…</span>
        ) : null}
      </div>
      {items.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">
          {emptyMessage}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y border-aa-card-border bg-aa-table-head">
                {COLUMNS.map((col) => (
                  <th
                    key={col.label}
                    className={`whitespace-nowrap px-4 py-3 text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground ${
                      col.align === 'right' ? 'text-right' : 'text-left'
                    }`}
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <RecordRow
                  key={row.id}
                  row={row}
                  expanded={expandedId === row.id}
                  onToggle={() =>
                    setExpandedId((current) =>
                      current === row.id ? null : row.id
                    )
                  }
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-aa-card-border px-4 py-3">
        <span className="text-xs text-muted-foreground">
          Showing {fmtInt(firstShown)}–{fmtInt(lastShown)} of {fmtInt(total)}
        </span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={page <= 1 || isFetching}
            onClick={() => goToPage(page - 1)}
            className={pagerButtonClass}
          >
            Previous
          </button>
          <span className="text-xs font-medium text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages || isFetching}
            onClick={() => goToPage(page + 1)}
            className={pagerButtonClass}
          >
            Next
          </button>
        </div>
      </div>
    </section>
  );
};

export default RawTab;
