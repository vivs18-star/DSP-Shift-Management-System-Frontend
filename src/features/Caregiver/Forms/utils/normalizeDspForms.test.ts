import { describe, expect, it } from 'vitest';

import { normalizeDspFormList } from './normalizeDspForms';

const row = (id: string) => ({
  template: { id: `t-${id}`, name: `Form ${id}`, templateType: 'GENERIC_FORM' },
  publishedVersion: { id: `v-${id}`, version: 1 },
  hasSubmitted: false,
  submittedAt: null
});

describe('normalizeDspFormList', () => {
  it('returns an array unchanged when every row is valid', () => {
    const rows = [row('a'), row('b')];
    expect(normalizeDspFormList(rows)).toEqual(rows);
  });

  it('returns an empty list for missing or non-list payloads', () => {
    expect(normalizeDspFormList(undefined)).toEqual([]);
    expect(normalizeDspFormList(null)).toEqual([]);
    expect(normalizeDspFormList('oops')).toEqual([]);
    expect(normalizeDspFormList(42)).toEqual([]);
  });

  it('recovers rows from an array spread into an object', () => {
    const payload = { 0: row('a'), 1: row('b') };
    expect(normalizeDspFormList(payload)).toHaveLength(2);
  });

  it('drops rows without a template or a published version', () => {
    const rows = [
      row('a'),
      { ...row('b'), template: null },
      { ...row('c'), publishedVersion: undefined },
      null,
      'bad'
    ];
    const result = normalizeDspFormList(rows);
    expect(result).toHaveLength(1);
    expect(result[0].template.id).toBe('t-a');
  });
});
