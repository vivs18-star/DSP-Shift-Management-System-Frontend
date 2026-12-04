import { useEffect, useState } from 'react';

import clsx from 'clsx';

import Icon from '@lib/Common/Icon';

import { friendlyRiskLabel } from '../lib/formatLabels';
import type { AiAnalyticsSummary, OperationalRiskLevel } from '../types';

const RISK_BANNER: Record<OperationalRiskLevel, string> = {
  Low: 'border-success/30 bg-success/10 text-foreground',
  Medium: 'border-warning/40 bg-warning/10 text-foreground',
  High: 'border-primary/40 bg-primary/10 text-foreground',
  Critical: 'border-destructive/40 bg-destructive/10 text-foreground'
};

interface AnalyticsSummaryStripProps {
  summary: AiAnalyticsSummary | null;
  isLoading?: boolean;
  /** When true, show a compact bar so the chat feed gets more vertical space. */
  compact?: boolean;
}

export const AnalyticsSummaryStrip = ({
  summary,
  isLoading,
  compact = false
}: AnalyticsSummaryStripProps) => {
  const [expanded, setExpanded] = useState(!compact);

  useEffect(() => {
    if (compact) setExpanded(false);
  }, [compact]);

  if (isLoading) {
    return (
      <div className="shrink-0 rounded-xl border border-aa-card-border bg-aa-card p-4 shadow-[var(--aa-card-shadow)]">
        <div className="h-4 w-48 animate-pulse rounded bg-muted" />
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index} className="h-14 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="shrink-0 rounded-xl border border-aa-card-border bg-aa-card p-3 text-sm text-muted-foreground shadow-[var(--aa-card-shadow)]">
        Operations snapshot is unavailable right now. You can still ask questions below.
      </div>
    );
  }

  const banner = RISK_BANNER[summary.operational_health] ?? RISK_BANNER.Low;
  const showDetails = expanded || !compact;
  const HeaderTag = compact ? 'button' : 'div';

  return (
    <div className="shrink-0 overflow-hidden rounded-xl border border-aa-card-border bg-aa-card shadow-[var(--aa-card-shadow)]">
      <HeaderTag
        {...(compact
          ? {
              type: 'button' as const,
              onClick: () => setExpanded((prev) => !prev),
              'aria-expanded': showDetails
            }
          : {})}
        className={clsx(
          'flex w-full items-start justify-between gap-3 px-4 py-2.5 text-left sm:px-5',
          banner,
          compact && 'cursor-pointer hover:opacity-95'
        )}
      >
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-aa-section-label">
            Operations snapshot
          </p>
          <p className="mt-0.5 truncate text-sm font-semibold text-foreground sm:text-base">
            {summary.headline}
          </p>
          {showDetails ? (
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {summary.operational_health_reason}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="rounded-full border border-aa-card-border bg-aa-card px-2.5 py-0.5 text-xs font-semibold text-foreground">
            {friendlyRiskLabel(summary.operational_health)}
          </span>
          {compact ? (
            <Icon
              name="chevronDown"
              className={clsx(
                'h-4 w-4 text-muted-foreground transition-transform',
                expanded && 'rotate-180'
              )}
            />
          ) : null}
        </div>
      </HeaderTag>

      {showDetails ? (
        <>
          <div className="grid grid-cols-2 gap-2 border-t border-aa-card-border p-3 sm:grid-cols-4 lg:grid-cols-8 sm:p-4">
            {summary.kpis.map((kpi) => (
              <div
                key={kpi.id}
                className={clsx(
                  'rounded-lg border px-2.5 py-2',
                  kpi.tone === 'critical' || kpi.tone === 'warning'
                    ? 'border-warning/40 bg-warning/10'
                    : 'border-aa-card-border bg-muted/20'
                )}
              >
                <p className="text-[10px] font-medium leading-snug text-muted-foreground">
                  {kpi.label}
                </p>
                <p className="mt-0.5 text-lg font-bold text-foreground">{kpi.value}</p>
              </div>
            ))}
          </div>

          {summary.insights.length > 0 ? (
            <div className="space-y-1.5 border-t border-aa-card-border bg-muted/10 px-3 py-3 sm:px-4">
              {summary.insights.map((insight) => (
                <div
                  key={insight.id}
                  className="rounded-lg border border-aa-card-border bg-aa-card px-3 py-2 text-sm"
                >
                  <p className="font-semibold text-foreground">{insight.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                    {insight.body}
                  </p>
                </div>
              ))}
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
};

export default AnalyticsSummaryStrip;
