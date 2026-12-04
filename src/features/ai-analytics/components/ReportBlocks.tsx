import { useMemo, type ReactNode } from 'react';

import { adaptBlocks } from '../lib/adaptBlocks';
import { buildReportLayoutGroups } from '../lib/reportLayout';

import {
  AlertCard,
  ChartBlock,
  DeepLinkBlock,
  InsightCard,
  KpiGridBlock,
  MarkdownBlock,
  ProgressBlock,
  RecommendationCard,
  TableBlock,
  TimelineBlock
} from './WidgetBlocks';

import type { AnalyticsReportBlock, OperationalRiskLevel } from '../types';

const renderBlock = (block: AnalyticsReportBlock, index: number) => {
  if (!block || typeof block !== 'object') return null;
  const key = `${block.type || 'block'}-${index}`;
  switch (block.type) {
    case 'metric_grid':
    case 'kpi':
    case 'kpi_grid':
      return <KpiGridBlock key={key} block={block} />;
    case 'bar_chart':
    case 'line_chart':
    case 'column_chart':
    case 'donut_chart':
    case 'pie_chart':
      return <ChartBlock key={key} block={block} />;
    case 'table':
      return <TableBlock key={key} block={block} />;
    case 'deep_link':
      return <DeepLinkBlock key={key} block={block} />;
    case 'insight_card':
    case 'findings_list':
      return <InsightCard key={key} block={block} />;
    case 'recommendation_card':
    case 'recommendation_list':
      return <RecommendationCard key={key} block={block} />;
    case 'opportunity_list':
      return (
        <InsightCard
          key={key}
          block={{ ...block, title: block.title || 'Opportunities' }}
        />
      );
    case 'alert_card':
    case 'risk_card':
      return <AlertCard key={key} block={block} />;
    case 'progress':
    case 'progress_circular':
      return <ProgressBlock key={key} block={block} />;
    case 'timeline':
      return <TimelineBlock key={key} block={block} />;
    case 'business_impact':
    case 'markdown':
      return <MarkdownBlock key={key} block={block} />;
    default: {
      if (
        block.title ||
        block.content ||
        block.items?.length ||
        (Array.isArray(block.data) && block.data.length)
      ) {
        if (Array.isArray(block.data) && block.data.length) {
          return (
            <ChartBlock key={key} block={{ ...block, type: 'column_chart' }} />
          );
        }
        if (Array.isArray(block.items) && block.items.length) {
          return <InsightCard key={key} block={block} />;
        }
        return <MarkdownBlock key={key} block={block} />;
      }
      return null;
    }
  }
};

interface ReportBlocksProps {
  blocks?: AnalyticsReportBlock[];
  riskLevel?: OperationalRiskLevel;
  riskReason?: string;
  /** Hide risk alerts entirely (fallback / error / zero-data reports). */
  suppressAlerts?: boolean;
}

export const ReportBlocks = ({
  blocks,
  riskLevel,
  riskReason,
  suppressAlerts = false
}: ReportBlocksProps) => {
  const adapted = useMemo(() => {
    const all = adaptBlocks(blocks || []);
    if (!suppressAlerts) return all;
    return all.filter(
      (block) => block.type !== 'alert_card' && block.type !== 'risk_card'
    );
  }, [blocks, suppressAlerts]);

  const layout = useMemo(() => {
    const { content, alerts } = buildReportLayoutGroups(adapted);
    const nodes: ReactNode[] = [];

    content.forEach((group, groupIndex) => {
      switch (group.type) {
        case 'metric_row':
          nodes.push(
            <div
              key={`metric-row-${groupIndex}`}
              className={
                group.blocks.length > 1 ? 'grid gap-4 lg:grid-cols-2' : 'w-full'
              }
            >
              {group.blocks.map((block, blockIndex) =>
                renderBlock(block, groupIndex * 10 + blockIndex)
              )}
            </div>
          );
          break;
        case 'chart_row':
          nodes.push(
            <div
              key={`chart-row-${groupIndex}`}
              className="grid gap-4 lg:grid-cols-2"
            >
              {group.blocks.map((block, blockIndex) =>
                renderBlock(block, groupIndex * 10 + blockIndex)
              )}
            </div>
          );
          break;
        case 'chart_grid':
          group.rows.forEach((row, rowIndex) => {
            nodes.push(
              <div
                key={`chart-grid-${groupIndex}-${rowIndex}`}
                className={
                  row.length > 1
                    ? 'grid gap-4 lg:grid-cols-2'
                    : 'grid max-w-xl gap-4'
                }
              >
                {row.map((block, blockIndex) =>
                  renderBlock(
                    block,
                    groupIndex * 100 + rowIndex * 10 + blockIndex
                  )
                )}
              </div>
            );
          });
          break;
        case 'chart':
          nodes.push(
            <div key={`chart-${groupIndex}`} className="grid max-w-xl gap-4">
              {renderBlock(group.block, groupIndex)}
            </div>
          );
          break;
        case 'insight_pair':
          nodes.push(
            <div
              key={`insight-${groupIndex}`}
              className="grid gap-4 lg:grid-cols-2"
            >
              {renderBlock(group.left, groupIndex * 10)}
              {renderBlock(group.right, groupIndex * 10 + 1)}
            </div>
          );
          break;
        case 'block':
          nodes.push(
            <div key={`block-${groupIndex}`}>
              {renderBlock(group.block, groupIndex)}
            </div>
          );
          break;
        default:
          break;
      }
    });

    alerts.forEach((block, alertIndex) => {
      nodes.push(
        <div key={`alert-${alertIndex}`}>{renderBlock(block, alertIndex)}</div>
      );
    });

    if (
      !suppressAlerts &&
      !alerts.length &&
      riskLevel &&
      riskLevel !== 'Low' &&
      riskReason
    ) {
      nodes.push(
        <AlertCard
          key="fallback-risk-banner"
          block={{
            type: 'alert_card',
            title: 'Operational Risk Detected',
            level: riskLevel,
            severity:
              riskLevel === 'Critical' || riskLevel === 'High'
                ? 'critical'
                : riskLevel === 'Medium'
                  ? 'warning'
                  : 'info',
            reason: riskReason,
            items: [riskReason]
          }}
        />
      );
    }

    return nodes;
  }, [adapted, riskLevel, riskReason, suppressAlerts]);

  if (
    !adapted.length &&
    (suppressAlerts || !(riskLevel && riskLevel !== 'Low' && riskReason))
  ) {
    return null;
  }
  return <div className="flex flex-col gap-5">{layout}</div>;
};

export default ReportBlocks;
