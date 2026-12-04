import { describe, expect, it } from 'vitest';

import {
  containsInternalWording,
  getReportDataState,
  hasZeroData,
  isFallbackReport,
  toUserFacingText
} from './reportState';

import type { AnalyticsReportMessage } from '../types';

const base: AnalyticsReportMessage = {
  id: 'r1',
  role: 'assistant',
  question: 'How many shifts?',
  createdAt: Date.now()
};

describe('getReportDataState', () => {
  it('classifies error, unavailable, partial, complete', () => {
    expect(getReportDataState({ ...base, isError: true })).toBe('error');
    expect(getReportDataState({ ...base, data_status: 'unavailable' })).toBe(
      'unavailable'
    );
    expect(getReportDataState({ ...base, data_status: 'partial' })).toBe(
      'partial'
    );
    expect(getReportDataState({ ...base, tools_failed: 2 })).toBe('partial');
    expect(getReportDataState({ ...base, partial: true })).toBe('partial');
    expect(getReportDataState(base)).toBe('complete');
  });

  it('treats backend fallback markers as unavailable', () => {
    expect(getReportDataState({ ...base, is_fallback: true })).toBe(
      'unavailable'
    );
    expect(getReportDataState({ ...base, data_available: false })).toBe(
      'unavailable'
    );
    expect(
      getReportDataState({ ...base, is_fallback: false, data_available: true })
    ).toBe('complete');
    expect(isFallbackReport({ ...base, is_fallback: true })).toBe(true);
    expect(isFallbackReport({ ...base, data_available: false })).toBe(true);
    expect(isFallbackReport(base)).toBe(false);
  });
});

describe('toUserFacingText', () => {
  it('replaces technical detail with the generic message', () => {
    expect(
      toUserFacingText('ECONNREFUSED 127.0.0.1:8000', 'Generic message')
    ).toBe('Generic message');
    expect(toUserFacingText('12 shifts this week', 'Generic message')).toBe(
      '12 shifts this week'
    );
    expect(toUserFacingText('', 'Generic message')).toBe('');
  });
});

describe('hasZeroData', () => {
  it('is true when every metric is zero', () => {
    expect(
      hasZeroData({
        ...base,
        blocks: [
          {
            type: 'metric_grid',
            items: [
              { label: 'Active DSPs', value: 0 },
              { label: 'Queue', value: '0' }
            ]
          }
        ]
      })
    ).toBe(true);
  });

  it('is false when any metric is non-zero or there are no metrics', () => {
    expect(
      hasZeroData({
        ...base,
        blocks: [{ type: 'metric_grid', items: [{ label: 'DSPs', value: 3 }] }]
      })
    ).toBe(false);
    expect(hasZeroData(base)).toBe(false);
  });
});

describe('containsInternalWording', () => {
  it('flags internal detail and passes admin-facing copy', () => {
    expect(
      containsInternalWording('AI orchestrator unavailable — fallback')
    ).toBe(true);
    expect(containsInternalWording('HTTP 500 from http://localhost:8000')).toBe(
      true
    );
    expect(
      containsInternalWording(
        'The full analysis is temporarily unavailable. Here is a quick summary of the latest numbers.'
      )
    ).toBe(false);
    expect(containsInternalWording('No activity in this window')).toBe(false);
  });
});
