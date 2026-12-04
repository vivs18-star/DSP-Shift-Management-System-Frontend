import axios from 'axios';
import { describe, expect, it } from 'vitest';

import {
  fmtCost,
  fmtDateTimeParts,
  fmtInt,
  fmtMs,
  fmtPct,
  shortModelName
} from './format';
import { buildQueryParams } from './pivot';

import type { LlmUsageFilters } from '../types';

const baseFilters = (): LlmUsageFilters => ({
  startDate: '2026-01-01',
  endDate: '2026-01-07',
  featureArea: [],
  feature: [],
  model: [],
  status: [],
  userId: []
});

describe('format helpers', () => {
  it('formats integers with grouping', () => {
    expect(fmtInt(1234567)).toBe('1,234,567');
    expect(fmtInt(null)).toBe('—');
  });

  it('shortens Bedrock model ids', () => {
    expect(shortModelName('us.anthropic.claude-haiku-4-5-20251001-v1:0')).toBe(
      'claude-haiku-4-5'
    );
    expect(shortModelName('us.amazon.nova-micro-v1:0')).toBe('nova-micro');
    expect(shortModelName('gpt-4o')).toBe('gpt-4o');
  });

  it('splits timestamps into UTC date and time', () => {
    expect(fmtDateTimeParts('2026-11-04T16:16:25Z')).toEqual({
      date: 'Nov 4, 2026',
      time: '4:16:25 PM'
    });
    expect(fmtDateTimeParts('bad')).toEqual({ date: 'bad', time: '' });
  });

  it('formats cost with four decimals', () => {
    expect(fmtCost(null)).toBe('—');
    expect(fmtCost(0.1)).toBe('$0.1000');
    expect(fmtCost(1234.5)).toBe('$1,234.5000');
  });

  it('formats latency ms', () => {
    expect(fmtMs(null)).toBe('—');
    expect(fmtMs(1234.6)).toBe('1,235 ms');
  });

  it('formats percent', () => {
    expect(fmtPct(null)).toBe('—');
    expect(fmtPct(12.34)).toBe('12.3%');
  });
});

describe('buildQueryParams', () => {
  it('serializes repeated array keys and omits empty arrays', () => {
    const params = buildQueryParams({
      ...baseFilters(),
      feature: ['a', 'b'],
      featureArea: [],
      status: ['success']
    });

    const query = axios
      .getUri({
        url: 'http://test',
        params,
        paramsSerializer: { indexes: null }
      })
      .split('?')[1];

    expect(query).toContain('startDate=2026-01-01');
    expect(query).toContain('endDate=2026-01-07');
    expect(query).toContain('feature=a');
    expect(query).toContain('feature=b');
    expect(query).toContain('status=success');
    expect(query).not.toContain('featureArea');
    expect(query).not.toContain('model=');
    expect(query).not.toContain('userId=');
  });

  it('includes page when provided', () => {
    const params = buildQueryParams(baseFilters(), 2);
    expect(params.page).toBe(2);
    expect(params.limit).toBe(50);
  });
});
