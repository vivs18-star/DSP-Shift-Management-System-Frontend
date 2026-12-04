import { fmtCost, fmtInt, fmtMs, fmtPct } from '../lib/format';

import type { LlmUsageSummaryRow } from '../types';

const KpiCard = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-xl border border-aa-card-border bg-aa-card px-4 py-4 shadow-[var(--aa-card-shadow)]">
    <p className="text-2xl font-bold tabular-nums leading-none tracking-tight text-foreground">
      {value}
    </p>
    <p className="mt-2 text-[11px] font-medium leading-snug text-muted-foreground">
      {label}
    </p>
  </div>
);

export const KpiRow = ({ kpis }: { kpis: LlmUsageSummaryRow }) => (
  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-7">
    <KpiCard label="LLM calls" value={fmtInt(kpis.calls)} />
    <KpiCard label="Total tokens" value={fmtInt(kpis.totalTokens)} />
    <KpiCard label="Input tokens" value={fmtInt(kpis.inputTokens)} />
    <KpiCard label="Output tokens" value={fmtInt(kpis.outputTokens)} />
    <KpiCard
      label="Est. cost"
      value={kpis.estCost == null ? 'no pricing' : fmtCost(kpis.estCost)}
    />
    <KpiCard label="Failure rate" value={fmtPct(kpis.failureRatePct)} />
    <KpiCard label="p95 latency" value={fmtMs(kpis.p95LatencyMs)} />
  </div>
);

export default KpiRow;
