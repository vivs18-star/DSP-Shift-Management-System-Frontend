import { Suspense, lazy, useEffect, useMemo, useState } from 'react';

import Icon, { type IconNameType } from '@lib/Common/Icon';
import MarkdownText from '@lib/Common/MarkdownText';
import clsx from 'clsx';
import { Link } from 'react-router-dom';

import {
  chartPalette,
  extractChartRows,
  inferMetricIcon,
  inferMetricStatus,
  resolveChartKind,
  type MetricStatus
} from '../lib/adaptBlocks';
import {
  resolveDonutLegendColor,
  resolveDonutSegmentColor
} from '../lib/chartColors';
import { resolveAnalyticsLinkPath } from '../lib/deepLinks';
import {
  humanizeAnalyticsLabel,
  isAlertTableColumn,
  normalizeBlockTitle
} from '../lib/formatLabels';
import {
  formatDisplayCellValue,
  isHiddenAnalyticsColumn,
  sanitizeTableBlock
} from '../lib/sanitizeDisplay';

import type { AnalyticsReportBlock } from '../types';
import type { Options } from 'highcharts';

const HighchartsReact = lazy(() => import('highcharts-react-official'));

type HighchartsModule = typeof import('highcharts');

let highchartsPromise: Promise<HighchartsModule> | null = null;

const loadHighcharts = () => {
  if (!highchartsPromise) {
    highchartsPromise = import('highcharts');
  }
  return highchartsPromise;
};

const SectionTitle = ({
  children,
  trailing,
  subtle = false
}: {
  children: React.ReactNode;
  trailing?: React.ReactNode;
  subtle?: boolean;
}) => (
  <div className="mb-3 flex items-center justify-between gap-3">
    <h4
      className={clsx(
        'font-semibold text-foreground',
        subtle
          ? 'text-xs uppercase tracking-[0.08em] text-aa-section-label'
          : 'text-sm'
      )}
    >
      {children}
    </h4>
    {trailing}
  </div>
);

export const BlockShell = ({
  children,
  className
}: {
  children: React.ReactNode;
  className?: string;
}) => (
  <div
    className={clsx(
      'rounded-xl border border-aa-card-border bg-aa-card px-4 py-4 shadow-[var(--aa-card-shadow)]',
      className
    )}
  >
    {children}
  </div>
);

const ChartFallback = () => (
  <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
    Loading chart…
  </div>
);

const HighchartsHost = ({
  options,
  height = 260,
  width = '100%'
}: {
  options: Options;
  height?: number;
  width?: number | string;
}) => {
  const [HC, setHC] = useState<HighchartsModule | null>(null);

  useEffect(() => {
    let active = true;
    void loadHighcharts().then((mod) => {
      if (active) setHC(mod);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!HC) return <ChartFallback />;

  return (
    <Suspense fallback={<ChartFallback />}>
      <HighchartsReact
        highcharts={HC}
        options={options}
        containerProps={{ style: { height, width } }}
      />
    </Suspense>
  );
};

/** Only trust icon names that exist in the shared Icon registry. */
const KNOWN_ICON_NAMES = new Set<IconNameType>([
  'calendarDays',
  'usersRound',
  'userRound',
  'aiassist',
  'filetext',
  'alert',
  'clock',
  'circlecheckmark',
  'circleplay',
  'warninground',
  'chartline',
  'calendar',
  'users',
  'singleuser',
  'adduser',
  'lightbulb',
  'circlecheck'
]);

const resolveMetricIconName = (
  label: string,
  provided?: string
): IconNameType => {
  if (provided && KNOWN_ICON_NAMES.has(provided as IconNameType)) {
    return provided as IconNameType;
  }
  return inferMetricIcon(label);
};

const metricAccentClass: Record<MetricStatus, string> = {
  healthy: 'from-success/80 to-success/20',
  warning: 'from-warning/90 to-warning/20',
  critical: 'from-destructive/90 to-destructive/20',
  info: 'from-primary/70 to-primary/15'
};

const reportItemLabel = (
  item: string | { label?: string; value?: string | number }
): string => (typeof item === 'string' ? item : String(item.label ?? ''));

export const KpiGridBlock = ({ block }: { block: AnalyticsReportBlock }) => {
  const items = Array.isArray(block.items)
    ? block.items.filter(
        (item) => !isHiddenAnalyticsColumn(reportItemLabel(item))
      )
    : [];
  const [expanded, setExpanded] = useState(false);
  if (!items.length) return null;

  const visibleItems = expanded ? items : items.slice(0, 8);
  const title = normalizeBlockTitle(block.title, 'Key Operational Metrics');

  return (
    <BlockShell className="h-full bg-gradient-to-b from-aa-card to-muted/10">
      <SectionTitle
        subtle
        trailing={
          items.length > 8 ? (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="text-xs font-semibold text-primary hover:text-primary/80"
            >
              {expanded ? 'Show less' : 'View all'}
            </button>
          ) : undefined
        }
      >
        {title}
      </SectionTitle>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {visibleItems.map((item, idx) => {
          if (!item || typeof item !== 'object') return null;
          const row = item as {
            label?: string;
            value?: string;
            trend?: string;
            icon?: string;
            status?: string;
            subtitle?: string;
            change_pct?: number;
          };
          const label = String(row.label ?? '');
          const value = String(row.value ?? '—');
          const status = (row.status ||
            inferMetricStatus(label, value, row.trend)) as MetricStatus;
          const iconName = resolveMetricIconName(label, row.icon);
          const trend = row.trend || 'flat';
          const change =
            typeof row.change_pct === 'number' ? row.change_pct : undefined;
          const trendTone =
            trend === 'up'
              ? 'text-success'
              : trend === 'down'
                ? 'text-destructive'
                : 'text-muted-foreground';
          const trendSymbol =
            trend === 'up' ? '▲' : trend === 'down' ? '▼' : '';

          return (
            <div
              key={`${row.label}-${idx}`}
              className="relative overflow-hidden rounded-lg border border-aa-card-border/80 bg-aa-card/90 p-3.5 shadow-sm"
            >
              <div
                className={clsx(
                  'absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r',
                  metricAccentClass[status] || metricAccentClass.info
                )}
              />
              <div className="mb-2 flex items-center justify-between gap-2">
                <div
                  className={clsx(
                    'flex h-7 w-7 items-center justify-center rounded-md',
                    status === 'healthy' && 'bg-success/15 text-success',
                    status === 'warning' &&
                      'bg-warning/20 text-warning-foreground',
                    status === 'critical' &&
                      'bg-destructive/15 text-destructive',
                    status === 'info' && 'bg-primary/10 text-primary'
                  )}
                >
                  <Icon
                    name={iconName}
                    className="h-3.5 w-3.5"
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                </div>
                {(trendSymbol || change != null) && (
                  <span
                    className={clsx('text-[10px] font-semibold', trendTone)}
                  >
                    {trendSymbol}
                    {change != null
                      ? ` ${change > 0 ? '+' : ''}${change}%`
                      : ''}
                  </span>
                )}
              </div>
              <p className="text-2xl font-bold tabular-nums leading-none tracking-tight text-foreground">
                {value}
              </p>
              <p className="mt-2 line-clamp-2 text-[11px] font-medium leading-snug text-muted-foreground">
                {humanizeAnalyticsLabel(label)}
              </p>
              {row.subtitle ? (
                <p className="mt-1 truncate text-[10px] text-muted-foreground/80">
                  {row.subtitle}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
    </BlockShell>
  );
};

export const ChartBlock = ({ block }: { block: AnalyticsReportBlock }) => {
  const rows = extractChartRows(block);
  const kind = resolveChartKind(block);

  const donutTotal = useMemo(
    () => Math.round(rows.reduce((sum, r) => sum + Math.abs(r.value), 0)),
    [rows]
  );

  const donutSeriesRows = useMemo(
    () => rows.filter((row) => Math.abs(row.value) > 0),
    [rows]
  );

  const options = useMemo<Options | null>(() => {
    if (!rows.length) return null;

    if (kind === 'donut') {
      const seriesRows = rows.filter((row) => Math.abs(row.value) > 0);
      return {
        chart: {
          type: 'pie',
          backgroundColor: 'transparent',
          height: 148,
          width: 148,
          spacing: [0, 0, 0, 0],
          margin: [0, 0, 0, 0]
        },
        title: { text: undefined },
        credits: { enabled: false },
        tooltip: {
          pointFormat: '<b>{point.y}</b> ({point.percentage:.1f}%)'
        },
        legend: { enabled: false },
        plotOptions: {
          pie: {
            innerSize: '68%',
            dataLabels: { enabled: false },
            borderWidth: 2,
            borderColor: 'var(--aa-card)',
            center: ['50%', '50%'],
            size: '100%',
            startAngle: 0,
            states: {
              hover: {
                halo: { size: 0 },
                brightness: 0.05
              }
            }
          }
        },
        series: [
          {
            type: 'pie',
            name: String(block.title || 'Distribution'),
            data: seriesRows.map((r, i) => ({
              name: humanizeAnalyticsLabel(r.label),
              y: Math.abs(r.value),
              color: resolveDonutSegmentColor(r.label, i)
            }))
          }
        ]
      };
    }

    if (kind === 'line') {
      return {
        chart: { type: 'line', backgroundColor: 'transparent', height: 260 },
        title: { text: undefined },
        credits: { enabled: false },
        xAxis: {
          categories: rows.map((r) => humanizeAnalyticsLabel(r.label)),
          lineColor: 'var(--aa-card-border)',
          tickColor: 'var(--aa-card-border)'
        },
        yAxis: {
          title: { text: undefined },
          gridLineColor: 'var(--aa-chart-grid)'
        },
        legend: { enabled: false },
        tooltip: { pointFormat: '<b>{point.y}</b>' },
        plotOptions: {
          line: {
            color: 'var(--primary)',
            marker: { radius: 4, fillColor: 'var(--primary)' },
            lineWidth: 2.5
          }
        },
        series: [
          {
            type: 'line',
            name: String(block.title || 'Trend'),
            data: rows.map((r) => r.value)
          }
        ]
      };
    }

    return {
      chart: { type: 'column', backgroundColor: 'transparent', height: 260 },
      title: { text: undefined },
      credits: { enabled: false },
      xAxis: {
        categories: rows.map((r) => humanizeAnalyticsLabel(r.label)),
        lineColor: 'var(--aa-card-border)',
        tickColor: 'var(--aa-card-border)'
      },
      yAxis: {
        title: { text: undefined },
        gridLineColor: 'var(--aa-chart-grid)'
      },
      legend: { enabled: false },
      tooltip: { pointFormat: '<b>{point.y}</b>' },
      plotOptions: {
        column: {
          borderRadius: 6,
          colorByPoint: true,
          colors: chartPalette,
          dataLabels: { enabled: false }
        }
      },
      series: [
        {
          type: 'column',
          name: String(block.title || 'Comparison'),
          data: rows.map((r) => r.value)
        }
      ]
    };
  }, [block.title, kind, rows]);

  if (!options) {
    return (
      <BlockShell className="h-full">
        <SectionTitle subtle>
          {normalizeBlockTitle(block.title, 'Chart')}
        </SectionTitle>
        <p className="py-6 text-center text-sm text-muted-foreground">
          No data for this window
        </p>
      </BlockShell>
    );
  }

  const chartTitle = normalizeBlockTitle(block.title, 'Distribution');

  if (kind === 'donut') {
    const maxValue = Math.max(...rows.map((row) => Math.abs(row.value)), 1);

    return (
      <BlockShell className="h-full bg-gradient-to-b from-aa-card to-muted/10">
        <SectionTitle subtle>{chartTitle}</SectionTitle>
        <div className="flex flex-col items-center gap-4">
          <div className="relative h-[148px] w-[148px] shrink-0">
            <HighchartsHost options={options} height={148} width={148} />
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[26px] font-bold leading-none tracking-tight text-foreground">
                {donutTotal}
              </span>
              <span className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                Total
              </span>
            </div>
          </div>
          <div className="w-full space-y-2.5">
            {rows.map((row, i) => {
              const displayValue =
                row.display ?? Math.round(Math.abs(row.value));
              const legendColor = resolveDonutLegendColor(
                row.label,
                row.value,
                i
              );
              const pct = Math.max(4, (Math.abs(row.value) / maxValue) * 100);
              return (
                <div key={`${row.label}-${i}`}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-foreground">
                      {humanizeAnalyticsLabel(row.label)}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-muted-foreground">
                      {displayValue}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted/80">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: legendColor }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        {donutSeriesRows.length === 0 ? (
          <p className="mt-3 text-center text-xs text-muted-foreground">
            No data available for this chart.
          </p>
        ) : null}
      </BlockShell>
    );
  }

  return (
    <BlockShell>
      {block.title ? <SectionTitle>{chartTitle}</SectionTitle> : null}
      <HighchartsHost options={options} height={260} />
    </BlockShell>
  );
};

export const TableBlock = ({ block }: { block: AnalyticsReportBlock }) => {
  const columns = Array.isArray(block.columns) ? block.columns.map(String) : [];
  const rows = Array.isArray(block.rows) ? block.rows : [];
  const { columns: visibleColumns, rows: visibleRows } = sanitizeTableBlock(
    columns,
    rows as unknown[][]
  );
  if (!visibleColumns.length || !visibleRows.length) return null;

  const friendlyColumns = visibleColumns.map((col) =>
    humanizeAnalyticsLabel(col)
  );
  const title = normalizeBlockTitle(block.title, 'Details');
  const linkColumn =
    typeof block.link_column === 'string' ? block.link_column : '';
  const linkPaths = Array.isArray(block.link_paths) ? block.link_paths : [];

  const impactBadgeClass: Record<string, string> = {
    High: 'bg-destructive/15 text-destructive',
    Medium: 'bg-warning/20 text-warning-foreground',
    Low: 'bg-success/15 text-success',
    Pending: 'bg-warning/20 text-warning-foreground',
    Completed: 'bg-success/15 text-success',
    Escalated: 'bg-destructive/15 text-destructive',
    Critical: 'bg-destructive text-destructive-foreground',
    ACTIVE: 'bg-success/15 text-success',
    RUNNING: 'bg-primary/15 text-primary'
  };

  return (
    <BlockShell className="overflow-hidden px-0 py-0">
      <div className="px-4 pt-4">
        <SectionTitle>{title}</SectionTitle>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-y border-aa-card-border bg-aa-table-head text-left">
              {friendlyColumns.map((col, i) => (
                <th
                  key={col}
                  className={clsx(
                    'px-4 py-3 text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground',
                    i === 0 ? 'text-left' : 'text-right'
                  )}
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row, ri) => (
              <tr
                key={ri}
                className="border-b border-aa-card-border last:border-0"
              >
                {visibleColumns.map((col, ci) => {
                  const cell = String(row[ci] ?? '');
                  const badge = impactBadgeClass[cell];
                  const alertColumn = isAlertTableColumn(col);
                  const numericValue = Number(cell.replace(/[^0-9.-]/g, ''));
                  const showAlertValue =
                    alertColumn &&
                    Number.isFinite(numericValue) &&
                    numericValue > 0;
                  const rowLink =
                    col === linkColumn && typeof linkPaths[ri] === 'string'
                      ? String(linkPaths[ri])
                      : '';

                  return (
                    <td
                      key={ci}
                      className={clsx(
                        'px-4 py-3.5',
                        ci === 0
                          ? 'text-left font-semibold text-foreground'
                          : 'text-right text-muted-foreground',
                        showAlertValue && 'font-semibold text-destructive'
                      )}
                    >
                      {rowLink ? (
                        <Link
                          to={rowLink}
                          className="font-semibold text-primary underline-offset-2 hover:underline"
                        >
                          {formatDisplayCellValue(cell)}
                        </Link>
                      ) : badge ? (
                        <span
                          className={clsx(
                            'inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                            badge
                          )}
                        >
                          {cell}
                        </span>
                      ) : /\[.+\]\(.+\)/.test(cell) || /\*\*|`/.test(cell) ? (
                        <MarkdownText
                          content={cell}
                          className={clsx(
                            'text-sm',
                            ci === 0
                              ? 'font-semibold text-foreground'
                              : 'text-muted-foreground',
                            showAlertValue && 'font-semibold text-destructive'
                          )}
                        />
                      ) : (
                        formatDisplayCellValue(
                          ci === 0 ? humanizeAnalyticsLabel(cell) : cell
                        )
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </BlockShell>
  );
};

export const InsightCard = ({ block }: { block: AnalyticsReportBlock }) => {
  const items = Array.isArray(block.items) ? block.items.map(String) : [];
  if (!items.length) return null;
  const title = normalizeBlockTitle(block.title, 'Key Operational Insights');

  return (
    <BlockShell className="h-full border-aa-insight-border bg-aa-insight-bg">
      <div className="mb-3 flex items-center gap-2.5">
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Icon name="lightbulb" className="h-4 w-4" />
        </span>
        <h4 className="text-base font-semibold text-aa-insight-title">
          {title}
        </h4>
      </div>
      <ul className="space-y-2.5">
        {items.map((item) => (
          <li
            key={item}
            className="flex gap-2 text-sm leading-5 text-foreground"
          >
            <span className="mt-0.5 shrink-0 text-primary">●</span>
            <MarkdownText
              content={item}
              className="text-sm leading-5 text-foreground"
            />
          </li>
        ))}
      </ul>
    </BlockShell>
  );
};

export const RecommendationCard = ({
  block
}: {
  block: AnalyticsReportBlock;
}) => {
  const items = Array.isArray(block.items) ? block.items.map(String) : [];
  if (!items.length) return null;
  const title = normalizeBlockTitle(block.title, 'Recommended Remediation');

  return (
    <BlockShell className="h-full border-aa-remediation-border bg-aa-remediation-bg">
      <div className="mb-3 flex items-center gap-2.5">
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-success text-success-foreground">
          <Icon name="circlecheckmark" className="h-4 w-4" />
        </span>
        <h4 className="text-base font-semibold text-aa-remediation-title">
          {title}
        </h4>
      </div>
      <ul className="space-y-2.5">
        {items.map((item) => (
          <li
            key={item}
            className="flex gap-2 text-sm leading-5 text-foreground"
          >
            <span className="mt-0.5 shrink-0 font-bold text-success">✓</span>
            <MarkdownText
              content={item}
              className="text-sm leading-5 text-foreground"
            />
          </li>
        ))}
      </ul>
    </BlockShell>
  );
};

export const AlertCard = ({ block }: { block: AnalyticsReportBlock }) => {
  const severity = String(block.severity || 'warning');
  const items = Array.isArray(block.items) ? block.items.map(String) : [];
  const reason = typeof block.reason === 'string' ? block.reason : '';
  const title = normalizeBlockTitle(block.title, 'Operational Risk Detected');
  const summary =
    reason ||
    items.find((item) => item !== title) ||
    'Review the highlighted operational risks and assign follow-up ownership.';

  const isCritical = severity === 'critical' || severity === 'warning';

  return (
    <div
      className={clsx(
        'flex flex-col gap-4 rounded-xl border px-4 py-4 sm:flex-row sm:items-center sm:justify-between',
        isCritical
          ? 'border-aa-risk-border bg-aa-risk-bg'
          : 'border-info/30 bg-info/10'
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        <span
          className={clsx(
            'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-primary-foreground',
            isCritical ? 'bg-destructive' : 'bg-info'
          )}
        >
          <Icon name="warninground" className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p
            className={clsx(
              'text-sm font-bold',
              isCritical ? 'text-aa-risk-text' : 'text-info'
            )}
          >
            {title}
            {block.level ? `: ${String(block.level)}` : ''}
          </p>
          <MarkdownText
            content={summary}
            className="mt-1 text-sm leading-5 text-foreground"
          />
          {items.length > 1 ? (
            <ul className="mt-2 space-y-1">
              {items
                .filter((item) => item !== reason && item !== summary)
                .map((item) => (
                  <li
                    key={item}
                    className="flex gap-1.5 text-sm text-muted-foreground"
                  >
                    <span className="shrink-0">•</span>
                    <MarkdownText
                      content={item}
                      className="text-sm text-muted-foreground"
                    />
                  </li>
                ))}
            </ul>
          ) : null}
        </div>
      </div>
      {isCritical ? (
        <button
          type="button"
          className="inline-flex shrink-0 items-center justify-center rounded-lg bg-destructive px-4 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-destructive-foreground"
          aria-label="Operational risk action required"
        >
          Action Required
        </button>
      ) : null}
    </div>
  );
};

export const ProgressBlock = ({ block }: { block: AnalyticsReportBlock }) => {
  const value = Number(block.value ?? 0);
  const pct = Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
  const status = String(block.status || 'info') as MetricStatus;
  const color =
    status === 'healthy'
      ? 'var(--success)'
      : status === 'warning'
        ? 'var(--warning)'
        : status === 'critical'
          ? 'var(--destructive)'
          : 'var(--primary)';
  const label = String(block.label || block.title || '');
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;

  return (
    <BlockShell>
      {block.title ? <SectionTitle>{block.title}</SectionTitle> : null}
      <div className="flex items-center gap-5">
        <div className="relative h-32 w-32 shrink-0">
          <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke="var(--aa-card-border)"
              strokeWidth="12"
            />
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke={color}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-xl font-bold text-foreground">
              {Math.round(pct)}%
            </span>
          </div>
        </div>
        <div>
          <p className="text-sm font-semibold text-foreground">{label}</p>
          <p className="mt-1 text-xs capitalize text-muted-foreground">
            {status} status
          </p>
        </div>
      </div>
    </BlockShell>
  );
};

export const TimelineBlock = ({ block }: { block: AnalyticsReportBlock }) => {
  const items = Array.isArray(block.items) ? block.items : [];
  if (!items.length) return null;
  return (
    <BlockShell>
      {block.title ? <SectionTitle>{block.title}</SectionTitle> : null}
      <ol className="relative ml-3 space-y-4 border-l border-aa-card-border">
        {items.map((item, idx) => {
          if (!item || typeof item !== 'object') {
            return (
              <li key={idx} className="ml-4 text-sm text-foreground">
                <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full bg-primary" />
                {String(item)}
              </li>
            );
          }
          const row = item as {
            label?: string;
            title?: string;
            description?: string;
            value?: string;
          };
          return (
            <li key={idx} className="ml-4">
              <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full bg-primary" />
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {row.label || row.title}
              </p>
              <p className="mt-0.5 text-sm text-foreground">
                {row.description || row.value || ''}
              </p>
            </li>
          );
        })}
      </ol>
    </BlockShell>
  );
};

export const MarkdownBlock = ({ block }: { block: AnalyticsReportBlock }) => {
  const content = String(block.content || '');
  if (!content) return null;
  return (
    <BlockShell>
      {block.title ? <SectionTitle>{block.title}</SectionTitle> : null}
      <MarkdownText content={content} className="text-sm text-foreground" />
    </BlockShell>
  );
};

export const DeepLinkBlock = ({ block }: { block: AnalyticsReportBlock }) => {
  const path = resolveAnalyticsLinkPath({
    path: block.path,
    route_key: block.route_key,
    label: block.label
  });
  if (!path) return null;
  const label = String(block.label || 'Open');
  const reason = String(block.reason || '');

  return (
    <BlockShell className="border-primary/25 bg-primary/5">
      {block.title ? <SectionTitle>{block.title}</SectionTitle> : null}
      <p className="mb-2 text-sm text-muted-foreground">
        {reason || 'Use the link below to open in a new tab.'}
      </p>
      <a
        href={path}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Open ${label} in a new tab`}
        className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground no-underline transition-colors hover:bg-primary/90"
      >
        {label}
        <span aria-hidden="true">↗</span>
      </a>
    </BlockShell>
  );
};

/** Legacy flat renderer — prefer ReportBlocks for layout orchestration. */
export const WidgetBlocks = ({
  blocks
}: {
  blocks: AnalyticsReportBlock[];
}) => {
  if (!blocks.length) return null;

  return (
    <div className="flex flex-col gap-4">
      {blocks.map((block, index) => {
        const type = String(block.type || '');
        if (type === 'metric_grid' || type === 'kpi_grid' || type === 'kpi') {
          return <KpiGridBlock key={index} block={block} />;
        }
        if (
          type === 'donut_chart' ||
          type === 'pie_chart' ||
          type === 'column_chart' ||
          type === 'bar_chart' ||
          type === 'line_chart'
        ) {
          return <ChartBlock key={index} block={block} />;
        }
        if (type === 'table') {
          return <TableBlock key={index} block={block} />;
        }
        if (type === 'insight_card' || type === 'findings_list') {
          return <InsightCard key={index} block={block} />;
        }
        if (type === 'recommendation_card') {
          return <RecommendationCard key={index} block={block} />;
        }
        if (type === 'alert_card') {
          return <AlertCard key={index} block={block} />;
        }
        if (block.content) {
          return <MarkdownBlock key={index} block={block} />;
        }
        return null;
      })}
    </div>
  );
};
