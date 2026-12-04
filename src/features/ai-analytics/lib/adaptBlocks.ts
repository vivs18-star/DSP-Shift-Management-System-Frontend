import type { IconNameType } from '@lib/Common/Icon';

import type { AnalyticsReportBlock } from '../types';
import { sanitizeTableBlock } from './sanitizeDisplay';

export type MetricStatus = 'healthy' | 'warning' | 'critical' | 'info';

export type ChartKind = 'donut' | 'column' | 'line';

const DISTRIBUTION_TITLE =
  /\b(shift|status|queue|mix|distribution|breakdown|completion|documentation|type)\b/i;
const TREND_TITLE = /\b(trend|over time|daily|weekly|monthly|growth|hours|pending)\b/i;

export const inferMetricIcon = (label: string): IconNameType => {
  const l = label.toLowerCase();
  if (/running|in[\s_-]?progress|pending[\s_-]?clock/.test(l)) return 'circleplay';
  if (/shift|visit|session|clock|calendar/.test(l)) return 'calendarDays';
  if (/client|patient/.test(l)) return 'usersRound';
  if (/dsp|staff|provider|workforce|new dsp/.test(l)) return 'userRound';
  if (/queue|review|assist|ai/.test(l)) return 'aiassist';
  if (/note|draft|unsigned|documentation|compliance/.test(l)) return 'filetext';
  if (/ticket|support|incident|alert/.test(l)) return 'alert';
  if (/hour|pending|time/.test(l)) return 'clock';
  if (/complete|tick|done/.test(l)) return 'circlecheckmark';
  if (/warn|risk|fail|backlog|missing/.test(l)) return 'warninground';
  return 'chartline';
};

export const inferMetricStatus = (
  label: string,
  value: string,
  trend?: string
): MetricStatus => {
  const l = label.toLowerCase();
  const numeric = Number(String(value).replace(/[^0-9.-]/g, ''));
  const hasNum = Number.isFinite(numeric);

  if (/escalat|fail|backlog|missing|critical|incomplete|unsigned/.test(l) && hasNum) {
    if (numeric >= 50) return 'critical';
    if (numeric >= 1) return 'warning';
  }
  if (trend === 'down' && /completed|active|new/.test(l)) return 'critical';
  if (trend === 'up' && /completed|active|new/.test(l)) return 'healthy';
  if (/completed|healthy|active/.test(l)) return 'healthy';
  return 'info';
};

export const statusIconClass: Record<MetricStatus, string> = {
  healthy: 'bg-[var(--aa-metric-icon-healthy)]',
  warning: 'bg-[var(--aa-metric-icon-warning)]',
  critical: 'bg-[var(--aa-metric-icon-critical)]',
  info: 'bg-[var(--aa-metric-icon-info)]'
};

export const chartPalette = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--primary)',
  'var(--destructive)',
  'var(--success)'
];

const chartRows = (
  block: AnalyticsReportBlock
): Array<{ label: string; value: number; display: string }> => {
  const data = Array.isArray(block.data) ? block.data : [];
  return data
    .map((entry) => {
      if (!entry || typeof entry !== 'object') return null;
      const row = entry as Record<string, unknown>;
      const label = String(row.label ?? row[String(block.xKey || 'label')] ?? '');
      const value = Number(row.value ?? row[String(block.yKey || 'value')] ?? 0);
      const display = row.display != null ? String(row.display) : String(value);
      if (!label) return null;
      return { label, value: Number.isFinite(value) ? value : 0, display };
    })
    .filter((r): r is { label: string; value: number; display: string } => Boolean(r));
};

export const resolveChartKind = (block: AnalyticsReportBlock): ChartKind => {
  const type = String(block.type || '');
  const title = String(block.title || '');

  if (type === 'donut_chart' || type === 'pie_chart') return 'donut';
  if (type === 'line_chart' || TREND_TITLE.test(title)) return 'line';
  if (type === 'column_chart' || type === 'bar_chart') return 'column';
  if (DISTRIBUTION_TITLE.test(title) && chartRows(block).length <= 8) return 'donut';
  return 'column';
};

export const extractChartRows = chartRows;

export const adaptBlocks = (
  blocks: AnalyticsReportBlock[]
): AnalyticsReportBlock[] =>
  blocks
    .filter((block): block is AnalyticsReportBlock => Boolean(block && typeof block === 'object'))
    .map((block) => {
      if (block.type === 'kpi' || block.type === 'kpi_grid') {
        return { ...block, type: 'metric_grid' };
      }
      if (block.type === 'bar_chart') {
        return { ...block, type: 'column_chart' };
      }
      if (block.type === 'findings_list') {
        return { ...block, type: 'insight_card' };
      }
      if (block.type === 'recommendation_list') {
        return { ...block, type: 'recommendation_card' };
      }
      if (block.type === 'table' && Array.isArray(block.columns) && Array.isArray(block.rows)) {
        const { columns, rows } = sanitizeTableBlock(
          block.columns.map(String),
          block.rows as unknown[][]
        );
        return { ...block, columns, rows };
      }
      return block;
    })
    .filter((block) => {
      const type = String(block.type || '');
      if (type === 'metric_grid') {
        return Array.isArray(block.items) && block.items.length > 0;
      }
      if (type.endsWith('_chart') || type === 'pie_chart') {
        return Array.isArray(block.data) && block.data.length > 0;
      }
      if (type === 'table') {
        return Array.isArray(block.rows) && block.rows.length > 0;
      }
      if (type === 'insight_card' || type === 'recommendation_card') {
        return Array.isArray(block.items) && block.items.length > 0;
      }
      return true;
    });
