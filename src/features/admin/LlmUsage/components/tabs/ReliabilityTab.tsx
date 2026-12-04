import type { ReactNode } from 'react';

import { fmtInt, fmtMs } from '../../lib/format';

import type { LlmUsageDashboard } from '../../types';

type Reliability = LlmUsageDashboard['reliability'];

const SimpleTable = ({
  title,
  headers,
  rows,
  emptyMessage
}: {
  title: string;
  headers: string[];
  rows: ReactNode[][];
  emptyMessage: string;
}) => (
  <section className="overflow-hidden rounded-xl border border-aa-card-border bg-aa-card shadow-[var(--aa-card-shadow)]">
    <div className="px-4 pt-4">
      <h3 className="mb-3 text-sm font-semibold text-foreground">{title}</h3>
    </div>
    {rows.length === 0 ? (
      <p className="px-4 pb-6 text-center text-sm text-muted-foreground">
        {emptyMessage}
      </p>
    ) : (
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-y border-aa-card-border bg-aa-table-head text-left">
              {headers.map((col, i) => (
                <th
                  key={col}
                  className={`px-4 py-3 text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground ${
                    i === 0 ? 'text-left' : 'text-right'
                  }`}
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((cells, ri) => (
              <tr
                key={ri}
                className="border-b border-aa-card-border last:border-0"
              >
                {cells.map((cell, ci) => (
                  <td
                    key={ci}
                    className={`px-4 py-3 tabular-nums ${
                      ci === 0
                        ? 'text-left font-semibold text-foreground'
                        : 'text-right text-muted-foreground'
                    }`}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
  </section>
);

export const ReliabilityTab = ({
  reliability,
  emptyMessage
}: {
  reliability: Reliability;
  emptyMessage: string;
}) => {
  const hasAny =
    reliability.statusByFeature.length > 0 ||
    reliability.latencyByFeature.length > 0 ||
    reliability.errors.length > 0;

  if (!hasAny) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        {emptyMessage}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <SimpleTable
          title="Status by feature"
          headers={['Feature', 'Status', 'Calls']}
          rows={reliability.statusByFeature.map((row) => [
            row.featureLabel,
            row.status,
            fmtInt(row.calls)
          ])}
          emptyMessage={emptyMessage}
        />
        <SimpleTable
          title="Error categories"
          headers={['Feature', 'Error category', 'Count']}
          rows={reliability.errors.map((row) => [
            row.featureLabel,
            row.errorCategory,
            fmtInt(row.count)
          ])}
          emptyMessage="No failed LLM calls in range."
        />
      </div>
      <SimpleTable
        title="Latency percentiles by feature"
        headers={['Feature', 'p50', 'p90', 'p95', 'p99']}
        rows={reliability.latencyByFeature.map((row) => [
          row.featureLabel,
          fmtMs(row.p50),
          fmtMs(row.p90),
          fmtMs(row.p95),
          fmtMs(row.p99)
        ])}
        emptyMessage={emptyMessage}
      />
      <p className="text-xs text-muted-foreground">
        {fmtInt(reliability.missingTokenCalls)} calls have no token usage
        (provider returned none, or the request failed before a response).
      </p>
    </div>
  );
};

export default ReliabilityTab;
