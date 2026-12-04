import { extractChartRows } from './adaptBlocks';
import type { AnalyticsReportBlock } from '../types';

export type ReportLayoutGroup =
  | { type: 'metric_row'; blocks: AnalyticsReportBlock[] }
  | { type: 'chart'; block: AnalyticsReportBlock }
  | { type: 'chart_row'; blocks: AnalyticsReportBlock[] }
  | { type: 'chart_grid'; rows: AnalyticsReportBlock[][] }
  | { type: 'insight_pair'; left: AnalyticsReportBlock; right: AnalyticsReportBlock }
  | { type: 'block'; block: AnalyticsReportBlock };

const normalizeKey = (value: string): string =>
  value.trim().toLowerCase().replace(/[\s_-]+/g, '');

const isMetricBlock = (block?: AnalyticsReportBlock): boolean =>
  Boolean(block && ['metric_grid', 'kpi', 'kpi_grid'].includes(String(block.type)));

const isDonutBlock = (block?: AnalyticsReportBlock): boolean =>
  Boolean(block && ['donut_chart', 'pie_chart'].includes(String(block.type)));

const isChartBlock = (block?: AnalyticsReportBlock): boolean =>
  Boolean(block?.type && /(_chart|pie_chart)$/.test(String(block.type)));

const isDiagramBlock = (block?: AnalyticsReportBlock): boolean =>
  isChartBlock(block) ||
  Boolean(block && ['progress', 'progress_circular'].includes(String(block.type)));

const isInsightBlock = (block?: AnalyticsReportBlock): boolean =>
  Boolean(
    block &&
      ['insight_card', 'findings_list', 'opportunity_list'].includes(String(block.type))
  );

const isRecommendationBlock = (block?: AnalyticsReportBlock): boolean =>
  Boolean(
    block &&
      ['recommendation_card', 'recommendation_list'].includes(String(block.type))
  );

const isAlertBlock = (block?: AnalyticsReportBlock): boolean =>
  Boolean(block && ['alert_card', 'risk_card'].includes(String(block.type)));

const metricItemCount = (block: AnalyticsReportBlock): number =>
  Array.isArray(block.items) ? block.items.length : 0;

const labelsOverlap = (chart: AnalyticsReportBlock, metrics: AnalyticsReportBlock): boolean => {
  const chartLabels = extractChartRows(chart).map((row) => normalizeKey(row.label));
  const items = Array.isArray(metrics.items) ? metrics.items : [];
  const metricLabels = items.map((item) =>
    normalizeKey(String((item as { label?: string }).label ?? ''))
  );
  if (!chartLabels.length || !metricLabels.length) return false;

  const matches = metricLabels.filter((label) =>
    chartLabels.some(
      (chartLabel) =>
        chartLabel.includes(label) ||
        label.includes(chartLabel) ||
        chartLabel.replace(/s$/, '') === label.replace(/s$/, '')
    )
  );
  return matches.length >= Math.min(metricLabels.length, chartLabels.length);
};

const isCompactMetric = (block: AnalyticsReportBlock): boolean =>
  isMetricBlock(block) && metricItemCount(block) <= 4;

const isInsightOrTableGroup = (group: ReportLayoutGroup): boolean =>
  group.type === 'insight_pair' ||
  (group.type === 'block' &&
    ['table', 'timeline', 'markdown', 'business_impact'].includes(
      String(group.block.type)
    ));

/** Batch extracted charts into parallel rows (2 per row on large screens). */
const batchChartsIntoGrid = (groups: ReportLayoutGroup[]): ReportLayoutGroup[] => {
  const charts: AnalyticsReportBlock[] = [];
  const rest: ReportLayoutGroup[] = [];

  for (const group of groups) {
    if (group.type === 'chart') {
      charts.push(group.block);
      continue;
    }
    if (group.type === 'chart_row') {
      charts.push(...group.blocks);
      continue;
    }
    if (group.type === 'block' && isDiagramBlock(group.block)) {
      charts.push(group.block);
      continue;
    }
    rest.push(group);
  }

  if (!charts.length) return rest;

  const rows: AnalyticsReportBlock[][] = [];
  for (let i = 0; i < charts.length; i += 2) {
    rows.push(charts.slice(i, i + 2));
  }

  const chartGrid: ReportLayoutGroup = { type: 'chart_grid', rows };

  let insertAt = rest.length;
  for (let i = 0; i < rest.length; i += 1) {
    if (isInsightOrTableGroup(rest[i])) {
      insertAt = i;
      break;
    }
  }

  let afterMetrics = 0;
  for (let i = 0; i < insertAt; i += 1) {
    if (rest[i].type === 'metric_row') afterMetrics = i + 1;
  }

  const finalInsert = afterMetrics > 0 ? afterMetrics : insertAt;
  return [...rest.slice(0, finalInsert), chartGrid, ...rest.slice(finalInsert)];
};

/** Prepare blocks for bento-style layout and remove redundant chart + metric pairs. */
export const buildReportLayoutGroups = (
  blocks: AnalyticsReportBlock[]
): { content: ReportLayoutGroup[]; alerts: AnalyticsReportBlock[] } => {
  const safeBlocks = blocks.filter((block) => Boolean(block?.type));
  const alerts = safeBlocks.filter((block) => isAlertBlock(block));
  const contentBlocks = safeBlocks.filter((block) => !isAlertBlock(block));
  const groups: ReportLayoutGroup[] = [];
  let index = 0;

  while (index < contentBlocks.length) {
    const block = contentBlocks[index];
    const next = contentBlocks[index + 1];
    const nextNext = contentBlocks[index + 2];

    if (isDonutBlock(block) && next && isMetricBlock(next) && labelsOverlap(block, next)) {
      groups.push({ type: 'chart', block });
      index += 2;
      continue;
    }

    if (isCompactMetric(block) && next && isCompactMetric(next)) {
      const row: AnalyticsReportBlock[] = [block];
      let cursor = index + 1;
      while (
        cursor < contentBlocks.length &&
        isCompactMetric(contentBlocks[cursor]) &&
        row.length < 2
      ) {
        row.push(contentBlocks[cursor]);
        cursor += 1;
      }
      groups.push({ type: 'metric_row', blocks: row });
      index = cursor;
      continue;
    }

    if (isChartBlock(block) && next && isChartBlock(next)) {
      groups.push({ type: 'chart_row', blocks: [block, next] });
      index += 2;
      continue;
    }

    if (
      isInsightBlock(block) &&
      next &&
      isRecommendationBlock(next) &&
      !isChartBlock(nextNext)
    ) {
      groups.push({ type: 'insight_pair', left: block, right: next });
      index += 2;
      continue;
    }

    if (isMetricBlock(block)) {
      groups.push({ type: 'metric_row', blocks: [block] });
      index += 1;
      continue;
    }

    if (isChartBlock(block)) {
      groups.push({ type: 'chart', block });
      index += 1;
      continue;
    }

    groups.push({ type: 'block', block });
    index += 1;
  }

  return { content: batchChartsIntoGrid(groups), alerts };
};
