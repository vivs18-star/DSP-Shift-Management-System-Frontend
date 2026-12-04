export type OperationalRiskLevel = 'Low' | 'Medium' | 'High' | 'Critical';

export interface AiAnalyticsKpi {
  id: string;
  label: string;
  value: string;
  hint?: string;
  tone: 'neutral' | 'positive' | 'warning' | 'critical';
}

export interface AiAnalyticsInsight {
  id: string;
  severity: 'info' | 'opportunity' | 'warning' | 'high' | 'critical';
  title: string;
  body: string;
}

export interface AiAnalyticsSummary {
  headline: string;
  kpis: AiAnalyticsKpi[];
  insights: AiAnalyticsInsight[];
  operational_health: OperationalRiskLevel;
  operational_health_reason: string;
  generated_at: string;
}

export type AnalyticsReportItem =
  | string
  | { label?: string; value?: string | number };

export interface AnalyticsReportBlock {
  type: string;
  title?: string;
  items?: AnalyticsReportItem[];
  columns?: string[];
  rows?: unknown[][];
  content?: string;
  /** Extra LLM/deep-link fields — named so they are not `unknown` via the index signature. */
  path?: string;
  route_key?: string;
  label?: string;
  reason?: string;
  severity?: string;
  data?: unknown;
  [key: string]: unknown;
}

export interface AnalyticsDeepLink {
  path: string;
  label?: string;
  reason?: string;
  route_key?: string;
}

export interface AnalyticsChatResponse {
  headline: string;
  summary: string;
  answer: string;
  blocks: AnalyticsReportBlock[];
  analytics: Record<string, unknown>;
  impact_metrics: Array<{ label: string; value: string; trend?: string }>;
  findings: string[];
  drivers: Array<{ driver: string; impact: string }>;
  risks: string[];
  recommendations: string[];
  opportunities: string[];
  business_impact?: string;
  supporting_metrics: Record<string, string | number>;
  risk_level: OperationalRiskLevel;
  risk_reason: string;
  is_predictive_request: boolean;
  predictive_notice?: string;
  tools_used?: string[];
  data_status?: 'complete' | 'partial' | 'unavailable';
  /** True when the live analysis was unavailable and a data-only fallback was returned. */
  is_fallback?: boolean;
  /** False when the figures are fallback/placeholder data and must not raise alerts. */
  data_available?: boolean;
  /** Links the user-facing response to server-side logs; never rendered. */
  correlation_id?: string | null;
  partial?: boolean;
  tools_failed?: number;
  response_mode?: 'factual' | 'analytical' | 'report' | 'conversational';
  narrative?: string;
  follow_up_questions?: string[];
  insights?: string[];
  deep_links?: AnalyticsDeepLink[];
  visualizations?: AnalyticsReportBlock[];
  tables?: AnalyticsReportBlock[];
}

export interface AnalyticsReportMessage {
  id: string;
  role: 'user' | 'assistant';
  question: string;
  createdAt: number | string;
  response?: Record<string, unknown>;
  headline?: string;
  summary?: string;
  blocks?: AnalyticsReportBlock[];
  follow_up_questions?: string[];
  deep_links?: AnalyticsDeepLink[];
  isError?: boolean;
  predictive_notice?: string;
  is_predictive_request?: boolean;
  impact_metrics?: Array<{ label: string; value: string; trend?: string }>;
  findings?: string[];
  drivers?: Array<{ driver: string; impact: string }>;
  risks?: string[];
  recommendations?: string[];
  opportunities?: string[];
  business_impact?: string;
  supporting_metrics?: Record<string, string | number>;
  risk_level?: OperationalRiskLevel;
  risk_reason?: string;
  response_mode?: 'factual' | 'analytical' | 'report' | 'conversational';
  data_status?: 'complete' | 'partial' | 'unavailable';
  is_fallback?: boolean;
  data_available?: boolean;
  partial?: boolean;
  tools_failed?: number;
  appointment_scope?: string;
  time_window?: string;
}

/**
 * Generic user-facing copy, matching the API's AI_ANALYTICS_USER_ERROR_MESSAGE.
 * Technical error details are never shown to users.
 */
export const AI_ANALYTICS_USER_ERROR_MESSAGE =
  "We couldn't load this report right now. Please try again.";

/** Notice shown when the response is a data-only fallback. */
export const AI_ANALYTICS_FALLBACK_NOTICE =
  'The full analysis is temporarily unavailable, so this is a quick summary of the latest numbers. Alerts are hidden until full data is available.';

export interface SendAnalyticsChatBody {
  message: string;
  conversation_id?: string;
  appointment_scope?: string;
  time_window?: string;
}

export interface AiAnalyticsSessionResponse {
  conversation_id: string;
  messages: AnalyticsReportMessage[];
}

export interface AnalyticsSuggestion {
  label: string;
  value: string;
}

export const AI_ANALYTICS_SUGGESTED_PROMPTS: AnalyticsSuggestion[] = [
  { label: 'How did we do this week?', value: 'What happened this week?' },
  {
    label: 'What needs my attention?',
    value: 'What needs my attention today?'
  },
  {
    label: 'Shifts scheduled tomorrow',
    value: 'How many shifts are scheduled for tomorrow?'
  },
  {
    label: 'Billing pipeline',
    value: 'What is the billing pipeline this month?'
  },
  {
    label: 'Expiring licenses',
    value: 'Which DSP certifications expire soon?'
  },
  { label: 'Open support tickets', value: 'Show open support tickets' }
];
