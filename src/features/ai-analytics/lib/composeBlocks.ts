import type { AnalyticsChatResponse, AnalyticsReportBlock } from '../types';
import { adaptBlocks } from './adaptBlocks';
import { resolveAnalyticsDeepLinks } from './deepLinks';

export const composeBlocks = (
  response?: AnalyticsChatResponse
): AnalyticsReportBlock[] => {
  if (!response) return [];
  const merged = [
    ...(response.blocks ?? []),
    ...(response.visualizations ?? []),
    ...(response.tables ?? [])
  ];
  const types = new Set(
    merged
      .filter((block) => Boolean(block && typeof block === 'object'))
      .map((block) => String(block.type || ''))
  );
  const insights = response.insights ?? [];
  const recommendations = response.recommendations ?? [];
  if (insights.length && !types.has('insight_card')) {
    const insightBlock: AnalyticsReportBlock = {
      type: 'insight_card',
      title: 'Key Operational Insights',
      items: insights
    };
    merged.push(insightBlock);
  }
  if (recommendations.length && !types.has('recommendation_card')) {
    const recBlock: AnalyticsReportBlock = {
      type: 'recommendation_card',
      title: 'Recommended Next Steps',
      items: recommendations
    };
    merged.push(recBlock);
  }
  return adaptBlocks(merged);
};

export const hydrateSessionMessage = (
  message: Record<string, unknown>
): import('../types').AnalyticsReportMessage => {
  const response =
    message.response && typeof message.response === 'object'
      ? (message.response as Record<string, unknown>)
      : {};
  const role = message.role === 'user' ? 'user' : 'assistant';

  if (role === 'user') {
    return {
      id: String(message.id || `session-${message.createdAt}`),
      role: 'user',
      question: String(message.question || ''),
      createdAt: message.createdAt as string | number
    };
  }

  return {
    id: String(message.id || `session-${message.createdAt}`),
    role: 'assistant',
    question: String(message.question || ''),
    createdAt: message.createdAt as string | number,
    headline: response.headline as string | undefined,
    summary: (response.summary || response.answer || response.narrative) as
      | string
      | undefined,
    blocks:
      response.response_mode === 'conversational'
        ? []
        : composeBlocks(response as unknown as AnalyticsChatResponse),
    follow_up_questions: response.follow_up_questions as string[] | undefined,
    deep_links: resolveAnalyticsDeepLinks(
      response.deep_links as import('../types').AnalyticsDeepLink[] | undefined
    ),
    predictive_notice: response.predictive_notice as string | undefined,
    is_predictive_request: Boolean(response.is_predictive_request),
    impact_metrics: response.impact_metrics as
      | import('../types').AnalyticsReportMessage['impact_metrics']
      | undefined,
    findings: response.findings as string[] | undefined,
    drivers: response.drivers as
      | import('../types').AnalyticsReportMessage['drivers']
      | undefined,
    risks: response.risks as string[] | undefined,
    recommendations: response.recommendations as string[] | undefined,
    opportunities: response.opportunities as string[] | undefined,
    business_impact: response.business_impact as string | undefined,
    supporting_metrics: response.supporting_metrics as
      | Record<string, string | number>
      | undefined,
    risk_level: response.risk_level as import('../types').OperationalRiskLevel | undefined,
    risk_reason: response.risk_reason as string | undefined,
    data_status: response.data_status as
      | import('../types').AnalyticsReportMessage['data_status']
      | undefined,
    is_fallback:
      typeof response.is_fallback === 'boolean'
        ? response.is_fallback
        : undefined,
    data_available:
      typeof response.data_available === 'boolean'
        ? response.data_available
        : undefined,
    partial:
      typeof response.partial === 'boolean' ? response.partial : undefined,
    tools_failed:
      typeof response.tools_failed === 'number'
        ? response.tools_failed
        : undefined,
    response_mode: response.response_mode as
      | import('../types').AnalyticsReportMessage['response_mode']
      | undefined
  };
};
