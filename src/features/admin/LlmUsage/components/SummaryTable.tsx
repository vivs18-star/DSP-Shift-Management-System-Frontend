import type { ReactNode } from 'react';

import { fmtCost, fmtInt, fmtMs, fmtPct } from '../lib/format';

import type { LlmUsageSummaryRow } from '../types';

export interface SummaryTableProps<T extends LlmUsageSummaryRow> {
  title: string;
  rows: T[];
  labelHeader: string;
  getLabel: (row: T) => string;
  getSubLabel?: (row: T) => string | null | undefined;
  extraHeaders?: string[];
  renderExtra?: (row: T) => ReactNode[];
  emptyMessage: string;
}

export function SummaryTable<T extends LlmUsageSummaryRow>({
  title,
  rows,
  labelHeader,
  getLabel,
  getSubLabel,
  extraHeaders = [],
  renderExtra,
  emptyMessage
}: SummaryTableProps<T>) {
  return (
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
                {[
                  labelHeader,
                  'Calls',
                  'Failures',
                  'Failure rate',
                  'Input tokens',
                  'Output tokens',
                  'Total tokens',
                  'Avg tokens/call',
                  'Avg latency',
                  'p95 latency',
                  'Est. cost',
                  ...extraHeaders
                ].map((col, i) => (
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
              {rows.map((row, idx) => {
                const label = getLabel(row);
                const subLabel = getSubLabel?.(row);
                const extra = renderExtra?.(row) ?? [];
                return (
                  <tr
                    key={`${label}-${idx}`}
                    className="border-b border-aa-card-border last:border-0"
                  >
                    <td className="px-4 py-3 text-left font-semibold text-foreground">
                      {label}
                      {subLabel ? (
                        <span className="block text-xs font-normal text-muted-foreground">
                          {subLabel}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
                      {fmtInt(row.calls)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
                      {fmtInt(row.failures)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
                      {fmtPct(row.failureRatePct)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
                      {fmtInt(row.inputTokens)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
                      {fmtInt(row.outputTokens)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
                      {fmtInt(row.totalTokens)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
                      {fmtInt(row.avgTokensPerCall)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
                      {fmtMs(row.avgLatencyMs)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
                      {fmtMs(row.p95LatencyMs)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
                      {row.estCost == null
                        ? 'no pricing'
                        : fmtCost(row.estCost)}
                    </td>
                    {extra.map((cell, ci) => (
                      <td
                        key={ci}
                        className="px-4 py-3 text-right tabular-nums text-muted-foreground"
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default SummaryTable;
