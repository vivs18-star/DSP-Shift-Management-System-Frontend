import { describe, expect, it } from 'vitest';

import {
  buildRunsQueryParams,
  categoryLabel,
  collectFindings,
  fmtCount,
  fmtDelta,
  fmtPeriodRange,
  fmtRatio,
  toTrendSeries
} from './format';

import type { AiAuditResult } from '../types';

const result = (overrides: Partial<AiAuditResult>): AiAuditResult => ({
  id: 'r',
  category: 'SHIFT_SUMMARY',
  totalDecisions: 0,
  reviewed: 0,
  pending: 0,
  truePositives: 0,
  falsePositives: 0,
  trueNegatives: 0,
  falseNegatives: 0,
  edited: 0,
  errors: 0,
  accuracy: null,
  precision: null,
  recall: null,
  f1Score: null,
  falsePositiveRate: null,
  falseNegativeRate: null,
  falseDiscoveryRate: null,
  editRate: null,
  reviewCoverage: null,
  errorRate: null,
  previousAccuracy: null,
  accuracyDelta: null,
  findings: [],
  ...overrides
});

describe('AI audit format helpers', () => {
  it('formats 0–1 ratios as percentages and missing values as a dash', () => {
    expect(fmtRatio(0.875)).toBe('87.5%');
    expect(fmtRatio(1)).toBe('100.0%');
    expect(fmtRatio(null)).toBe('—');
    expect(fmtRatio(undefined)).toBe('—');
  });

  it('formats accuracy deltas as signed percentage points', () => {
    expect(fmtDelta(0.025)).toBe('+2.5 pts');
    expect(fmtDelta(-0.04)).toBe('-4.0 pts');
    expect(fmtDelta(0)).toBe('0.0 pts');
    expect(fmtDelta(null)).toBe('—');
  });

  it('formats counts with grouping', () => {
    expect(fmtCount(1234)).toBe('1,234');
    expect(fmtCount(null)).toBe('—');
  });

  it('shows the exclusive period end as the last inclusive day', () => {
    expect(
      fmtPeriodRange('2026-11-02T00:00:00.000Z', '2026-11-09T00:00:00.000Z')
    ).toBe('Nov 2, 2026 – Nov 8, 2026');
    expect(fmtPeriodRange(null, null)).toBe('—');
  });

  it('labels known categories and passes unknown ones through', () => {
    expect(categoryLabel('INCIDENT_DETECTION')).toBe('Incident detection');
    expect(categoryLabel('SOMETHING_NEW')).toBe('SOMETHING_NEW');
  });
});

describe('buildRunsQueryParams', () => {
  it('sends only the filters that are set and valid', () => {
    expect(
      buildRunsQueryParams(
        { periodType: '', status: '', from: '', to: 'not-a-date' },
        1
      )
    ).toEqual({ page: 1, limit: 20 });

    expect(
      buildRunsQueryParams(
        {
          periodType: 'MONTHLY',
          status: 'FAILED',
          from: '2026-01-01',
          to: '2026-06-01'
        },
        3,
        10
      )
    ).toEqual({
      page: 3,
      limit: 10,
      periodType: 'MONTHLY',
      status: 'FAILED',
      from: '2026-01-01',
      to: '2026-06-01'
    });
  });
});

describe('collectFindings', () => {
  it('flattens findings across categories, most severe first', () => {
    const findings = collectFindings([
      result({
        category: 'SHIFT_SUMMARY',
        findings: [{ code: 'A', severity: 'INFO', message: 'info' }]
      }),
      result({
        category: 'INCIDENT_DETECTION',
        findings: [
          { code: 'B', severity: 'WARNING', message: 'warn' },
          { code: 'C', severity: 'CRITICAL', message: 'crit' }
        ]
      }),
      result({ category: 'WORKFLOW_AUTOMATION', findings: null })
    ]);

    expect(findings.map((f) => f.code)).toEqual(['C', 'B', 'A']);
    expect(findings[0].category).toBe('INCIDENT_DETECTION');
    expect(collectFindings(undefined)).toEqual([]);
  });
});

describe('toTrendSeries', () => {
  it('converts accuracy to percentages and keeps gaps', () => {
    const series = toTrendSeries([
      {
        runId: '1',
        periodStart: '2026-11-02T00:00:00.000Z',
        periodEnd: '2026-11-09T00:00:00.000Z',
        accuracy: 0.9,
        precision: null,
        recall: null,
        falsePositives: 2,
        falseNegatives: 1,
        reviewed: 10
      },
      {
        runId: '2',
        periodStart: '2026-11-09T00:00:00.000Z',
        periodEnd: '2026-11-16T00:00:00.000Z',
        accuracy: null,
        precision: null,
        recall: null,
        falsePositives: 0,
        falseNegatives: 0,
        reviewed: 0
      }
    ]);

    expect(series.categories).toEqual(['Nov 2', 'Nov 9']);
    expect(series.accuracy).toEqual([90, null]);
    expect(series.falsePositives).toEqual([2, 0]);
    expect(series.falseNegatives).toEqual([1, 0]);
    expect(series.hasData).toBe(true);
  });

  it('reports no data for an empty trend', () => {
    expect(toTrendSeries([]).hasData).toBe(false);
    expect(toTrendSeries(undefined).categories).toEqual([]);
  });
});
