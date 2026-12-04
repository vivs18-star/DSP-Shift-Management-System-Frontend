/**
 * Shapes mirror the API's `ai-audit` module (`/api/ai-audit`):
 * `AiAuditRun`, `AiAuditResult`, `AiAuditRunSummary`, the list / trend DTOs
 * and `TriggerAiAuditDto`. Fields the API may omit are optional or nullable so
 * the screens never crash on partial data.
 */

export const AI_AUDIT_PERIOD_TYPES = ['WEEKLY', 'MONTHLY'] as const;
export type AiAuditPeriodType = (typeof AI_AUDIT_PERIOD_TYPES)[number];

export const AI_AUDIT_RUN_STATUSES = ['RUNNING', 'COMPLETED', 'FAILED'] as const;
export type AiAuditRunStatus = (typeof AI_AUDIT_RUN_STATUSES)[number];

export type AiAuditTrigger = 'SCHEDULED' | 'MANUAL';

export const AI_AUDIT_CATEGORIES = [
  'CARE_PLAN_ALIGN',
  'SHIFT_SUMMARY',
  'INCIDENT_DETECTION',
  'CARE_PLAN_VALIDATION',
  'WORKFLOW_AUTOMATION'
] as const;
export type AiAuditCategory = (typeof AI_AUDIT_CATEGORIES)[number];

/** Same labels the API uses in `AI_AUDIT_CATEGORY_CONFIG`. */
export const AI_AUDIT_CATEGORY_LABELS: Record<AiAuditCategory, string> = {
  CARE_PLAN_ALIGN: 'Care plan alignment suggestions',
  SHIFT_SUMMARY: 'Shift summary suggestions',
  INCIDENT_DETECTION: 'Incident detection',
  CARE_PLAN_VALIDATION: 'Care plan validation rule',
  WORKFLOW_AUTOMATION: 'Workflow automation bots'
};

export const AI_AUDIT_PERIOD_TYPE_LABELS: Record<AiAuditPeriodType, string> = {
  WEEKLY: 'Weekly',
  MONTHLY: 'Monthly'
};

export const AI_AUDIT_STATUS_LABELS: Record<AiAuditRunStatus, string> = {
  RUNNING: 'Running',
  COMPLETED: 'Completed',
  FAILED: 'Failed'
};

export type AiAuditFindingSeverity = 'INFO' | 'WARNING' | 'CRITICAL';

export interface AiAuditFinding {
  code: string;
  severity: AiAuditFindingSeverity;
  message: string;
}

export interface AiAuditRunSummary {
  totalDecisions: number;
  reviewed: number;
  pending: number;
  truePositives: number;
  falsePositives: number;
  trueNegatives: number;
  falseNegatives: number;
  errors: number;
  overallAccuracy: number | null;
  previousOverallAccuracy: number | null;
  accuracyDelta: number | null;
  findingCount: number;
  warningCount: number;
  criticalCount: number;
  emailedTo?: number;
}

export interface AiAuditRun {
  id: string;
  orgId?: string;
  periodType: AiAuditPeriodType;
  /** Inclusive period start (ISO timestamp). */
  periodStart: string;
  /** Exclusive period end (ISO timestamp). */
  periodEnd: string;
  status: AiAuditRunStatus;
  trigger?: AiAuditTrigger;
  triggeredByUserId?: string | null;
  attempts?: number;
  startedAt?: string | null;
  completedAt?: string | null;
  errorMessage?: string | null;
  summary?: AiAuditRunSummary | null;
  createdAt?: string;
  updatedAt?: string;
}

/** Ratios are 0–1, or null when undefined (empty denominator / not observable). */
export interface AiAuditResult {
  id: string;
  runId?: string;
  category: AiAuditCategory;
  totalDecisions: number;
  reviewed: number;
  pending: number;
  truePositives: number;
  falsePositives: number;
  trueNegatives: number;
  falseNegatives: number;
  edited: number;
  errors: number;
  accuracy: number | null;
  precision: number | null;
  recall: number | null;
  f1Score: number | null;
  falsePositiveRate: number | null;
  falseNegativeRate: number | null;
  falseDiscoveryRate: number | null;
  editRate: number | null;
  reviewCoverage: number | null;
  errorRate: number | null;
  previousAccuracy: number | null;
  accuracyDelta: number | null;
  findings?: AiAuditFinding[] | null;
}

export interface AiAuditRunDetail extends AiAuditRun {
  results?: AiAuditResult[];
}

export interface AiAuditRunsPage {
  items: AiAuditRun[];
  total: number;
  page: number;
  limit: number;
}

export interface AiAuditTrendPoint {
  runId: string;
  periodStart: string;
  periodEnd: string;
  accuracy: number | null;
  precision: number | null;
  recall: number | null;
  falsePositives: number;
  falseNegatives: number;
  reviewed: number;
}

/** Empty string means "any". Dates are `YYYY-MM-DD` on the period start. */
export interface AiAuditRunFilters {
  periodType: AiAuditPeriodType | '';
  status: AiAuditRunStatus | '';
  from: string;
  to: string;
}

export interface TriggerAiAuditBody {
  periodType: AiAuditPeriodType;
  /** Any `YYYY-MM-DD` inside the period; defaults to the last completed one. */
  periodDate?: string;
  /** Re-run a period that was already audited. */
  force?: boolean;
}

export type TriggerAiAuditResult = AiAuditRunDetail & { executed: boolean };

export const AI_AUDIT_RUNS_PAGE_SIZE = 20;
export const AI_AUDIT_TREND_LIMIT = 12;

export type AiAuditQueryParams = Record<string, string | number>;
