import {
  AI_AUDIT_CATEGORY_LABELS,
  AI_AUDIT_RUNS_PAGE_SIZE,
  type AiAuditCategory,
  type AiAuditFinding,
  type AiAuditQueryParams,
  type AiAuditResult,
  type AiAuditRunFilters,
  type AiAuditTrendPoint
} from '../types';

const NA = '—';
const DAY_MS = 24 * 60 * 60 * 1000;
const YMD_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const isMissing = (
  value: number | null | undefined
): value is null | undefined =>
  value === null || value === undefined || Number.isNaN(value);

/** 0–1 ratio → `87.5%`; null / undefined → `—`. */
export const fmtRatio = (value: number | null | undefined): string =>
  isMissing(value) ? NA : `${(Math.round(value * 1000) / 10).toFixed(1)}%`;

/** Signed percentage-point change: `+2.5 pts`, `-4.0 pts`, `0.0 pts`. */
export const fmtDelta = (value: number | null | undefined): string => {
  if (isMissing(value)) return NA;
  const points = Math.round(value * 1000) / 10;
  const sign = points > 0 ? '+' : points < 0 ? '-' : '';
  return `${sign}${Math.abs(points).toFixed(1)} pts`;
};

export const fmtCount = (value: number | null | undefined): string =>
  isMissing(value) ? NA : Math.trunc(value).toLocaleString('en-US');

const toUtcDate = (value: string | null | undefined): Date | null => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const fmtUtcDay = (date: Date): string =>
  date.toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

/** Short `Nov 3` label for chart axes. */
export const fmtShortDay = (value: string | null | undefined): string => {
  const date = toUtcDate(value);
  if (!date) return value ?? NA;
  return date.toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric'
  });
};

/**
 * The API stores the period end as exclusive midnight, so the last audited
 * day is one day before it: `Nov 3, 2026 – Nov 9, 2026`.
 */
export const fmtPeriodRange = (
  start: string | null | undefined,
  end: string | null | undefined
): string => {
  const startDate = toUtcDate(start);
  const endDate = toUtcDate(end);
  if (!startDate) return NA;
  if (!endDate) return fmtUtcDay(startDate);
  const lastDay = new Date(endDate.getTime() - DAY_MS);
  const last = lastDay.getTime() < startDate.getTime() ? startDate : lastDay;
  return `${fmtUtcDay(startDate)} – ${fmtUtcDay(last)}`;
};

export const fmtDateTime = (value: string | null | undefined): string => {
  const date = toUtcDate(value);
  if (!date) return NA;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
};

export const categoryLabel = (category: string): string =>
  AI_AUDIT_CATEGORY_LABELS[category as AiAuditCategory] ?? category;

/** Query params for `GET /ai-audit/runs`; blank and malformed filters are dropped. */
export const buildRunsQueryParams = (
  filters: AiAuditRunFilters,
  page: number,
  limit: number = AI_AUDIT_RUNS_PAGE_SIZE
): AiAuditQueryParams => {
  const params: AiAuditQueryParams = { page, limit };
  if (filters.periodType) params.periodType = filters.periodType;
  if (filters.status) params.status = filters.status;
  if (YMD_PATTERN.test(filters.from)) params.from = filters.from;
  if (YMD_PATTERN.test(filters.to)) params.to = filters.to;
  return params;
};

const SEVERITY_RANK: Record<string, number> = {
  CRITICAL: 0,
  WARNING: 1,
  INFO: 2
};

/** Every finding of a run, most severe first, tagged with its category. */
export const collectFindings = (
  results: AiAuditResult[] | null | undefined
): Array<AiAuditFinding & { category: string }> =>
  (results ?? [])
    .flatMap((result) =>
      (result.findings ?? []).map((finding) => ({
        ...finding,
        category: result.category
      }))
    )
    .sort(
      (a, b) =>
        (SEVERITY_RANK[a.severity] ?? 3) - (SEVERITY_RANK[b.severity] ?? 3)
    );

/** Highcharts-ready series: accuracy as a percentage (null gaps kept). */
export const toTrendSeries = (points: AiAuditTrendPoint[] | null | undefined) => {
  const list = points ?? [];
  const pct = (value: number | null | undefined) =>
    isMissing(value) ? null : Math.round(value * 1000) / 10;
  return {
    categories: list.map((point) => fmtShortDay(point.periodStart)),
    accuracy: list.map((point) => pct(point.accuracy)),
    falsePositives: list.map((point) => point.falsePositives ?? 0),
    falseNegatives: list.map((point) => point.falseNegatives ?? 0),
    hasData: list.some(
      (point) =>
        !isMissing(point.accuracy) ||
        (point.falsePositives ?? 0) > 0 ||
        (point.falseNegatives ?? 0) > 0
    )
  };
};
