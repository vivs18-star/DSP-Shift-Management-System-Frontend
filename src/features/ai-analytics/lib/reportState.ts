import type { AnalyticsReportBlock, AnalyticsReportMessage } from '../types';

export type ReportDataState = 'error' | 'unavailable' | 'partial' | 'complete';

/**
 * Classify a report for UI treatment. States are driven by structured
 * backend flags (`data_status`, `partial`, `tools_failed`), never by
 * parsing display text.
 */
export function getReportDataState(
  report: AnalyticsReportMessage
): ReportDataState {
  if (report.isError) return 'error';
  if (
    report.data_status === 'unavailable' ||
    report.is_fallback === true ||
    report.data_available === false
  ) {
    return 'unavailable';
  }
  if (
    report.data_status === 'partial' ||
    report.partial ||
    (report.tools_failed ?? 0) > 0
  ) {
    return 'partial';
  }
  return 'complete';
}

/** True when the backend marked the report as a fallback / no live data. */
export function isFallbackReport(report: AnalyticsReportMessage): boolean {
  return report.is_fallback === true || report.data_available === false;
}

/** Collect every numeric value shown in metric items and table cells. */
export function extractNumericValues(
  blocks: AnalyticsReportBlock[] | undefined
): number[] {
  const values: number[] = [];
  const push = (value: unknown) => {
    if (typeof value === 'number' && Number.isFinite(value)) values.push(value);
    if (typeof value === 'string' && value.trim() !== '') {
      const parsed = Number(value.replace(/,/g, ''));
      if (Number.isFinite(parsed) && /^-?[\d.,]+%?$/.test(value.trim())) {
        values.push(parsed);
      }
    }
  };

  for (const block of blocks ?? []) {
    if (!block || typeof block !== 'object') continue;
    for (const item of block.items ?? []) {
      if (item && typeof item === 'object') push(item.value);
    }
    for (const row of block.rows ?? []) {
      if (Array.isArray(row)) row.forEach(push);
    }
  }
  return values;
}

/** True when a report shows real metrics and every one of them is zero. */
export function hasZeroData(report: AnalyticsReportMessage): boolean {
  const values = extractNumericValues(report.blocks);
  return values.length > 0 && values.every((value) => value === 0);
}

const INTERNAL_WORDING =
  /(fallback|orchestrator|python|localhost|127\.0\.0\.1|https?:\/\/|\bport\b|PYTHON_API_URL|SHIFT_SUMMARY|AI_SERVER_|HTTP\s*\d{3}|status\s*(code)?\s*\d{3}|ECONNREFUSED|exception)/i;

/** Guard used by tests (and safe to reuse) — internal detail must never render. */
export function containsInternalWording(text: string): boolean {
  return INTERNAL_WORDING.test(text);
}

/**
 * Text that is safe to show users: anything carrying technical detail
 * (hosts, status codes, stack wording) is replaced by `fallbackMessage`.
 */
export function toUserFacingText(
  text: string | undefined,
  fallbackMessage: string
): string {
  const trimmed = (text ?? '').trim();
  if (!trimmed) return '';
  return containsInternalWording(trimmed) ? fallbackMessage : trimmed;
}

export function formatTimeLabel(value: number | string | undefined): string {
  if (value == null) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function formatTimeWindowLabel(value?: string): string {
  switch (value) {
    case 'this_week':
      return 'This week';
    case 'last_week':
      return 'Last week';
    case 'this_month':
      return 'This month';
    default:
      return value ? value.replace(/_/g, ' ') : '';
  }
}

export function formatScopeLabel(value?: string): string {
  if (!value) return '';
  if (value === 'all') return 'All appointments';
  return value.replace(/_/g, ' ');
}
