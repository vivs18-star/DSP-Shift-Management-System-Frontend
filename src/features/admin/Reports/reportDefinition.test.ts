import { describe, expect, it } from 'vitest';

import {
  buildExportTable,
  defaultDefinitionForSource,
  definitionSignature,
  getFilterSupport,
  resolveSourceKey,
  sanitizeDashboardColumnKeys
} from './reportDefinition';

import type { ReportSourceDTO } from '@api/types/savedReport.dto';

const catalog: ReportSourceDTO[] = [
  {
    key: 'CLIENTS',
    label: 'Clients',
    rbacModule: 'CLIENTS',
    fields: [
      { key: 'clientName', label: 'Client', type: 'string', rbacModule: 'CLIENTS' },
      { key: 'status', label: 'Client Status', type: 'string', rbacModule: 'CLIENTS' }
    ]
  }
];

describe('resolveSourceKey', () => {
  it('defaults legacy definitions to SHIFTS', () => {
    expect(resolveSourceKey({})).toBe('SHIFTS');
    expect(resolveSourceKey(null)).toBe('SHIFTS');
    expect(resolveSourceKey({ source: 'DSPS' })).toBe('DSPS');
  });
});

describe('defaultDefinitionForSource', () => {
  it('uses catalog fields and labels when the dataset is loaded', () => {
    const definition = defaultDefinitionForSource('CLIENTS', catalog);
    expect(definition.source).toBe('CLIENTS');
    expect(definition.columns).toEqual([
      { key: 'clientName', label: 'Client' },
      { key: 'status', label: 'Client Status' }
    ]);
  });

  it('falls back to static defaults without a catalog', () => {
    const definition = defaultDefinitionForSource('SHIFTS');
    expect(definition.columns.map((column) => column.key)).toContain(
      'startedAt'
    );
    expect(definition.filters).toEqual([]);
  });
});

describe('getFilterSupport', () => {
  it('only requires people filters for shifts', () => {
    expect(getFilterSupport({ source: 'SHIFTS' }).requiresPeople).toBe(true);
    expect(getFilterSupport({ source: 'CLIENTS' })).toMatchObject({
      dsp: false,
      client: true,
      dateField: 'createdAt'
    });
    expect(getFilterSupport({ source: 'DSPS' })).toMatchObject({
      dsp: true,
      client: false
    });
  });
});

describe('sanitizeDashboardColumnKeys', () => {
  it('keeps only report columns, without duplicates', () => {
    expect(
      sanitizeDashboardColumnKeys(['status', 'secret', 'status'], {
        columns: [{ key: 'clientName' }, { key: 'status' }]
      })
    ).toEqual(['status']);
  });
});

describe('definitionSignature', () => {
  it('ignores labels and treats a missing source as SHIFTS', () => {
    expect(
      definitionSignature({ columns: [{ key: 'startedAt', label: 'Date' }] })
    ).toBe(
      definitionSignature({
        source: 'SHIFTS',
        columns: [{ key: 'startedAt' }],
        search: '  '
      })
    );
  });
});

describe('buildExportTable', () => {
  it('keeps one column per selected field in order', () => {
    const table = buildExportTable(
      [{ clientName: 'Ann Lee', status: 'ACTIVE', ignored: 'x' }],
      [
        { key: 'status', label: 'Status' },
        { key: 'clientName', label: 'Client' }
      ]
    );
    expect(table.headers).toEqual(['Status', 'Client']);
    expect(table.data).toEqual([{ Status: 'ACTIVE', Client: 'Ann Lee' }]);
  });

  it('suffixes duplicate labels so values are not lost', () => {
    const table = buildExportTable(
      [{ notes: 'a', 'carePlan.notes': 'b' }],
      [
        { key: 'notes', label: 'Notes' },
        { key: 'carePlan.notes', label: 'Notes' }
      ]
    );
    expect(table.headers).toEqual(['Notes', 'Notes (2)']);
    expect(table.data[0]).toEqual({ Notes: 'a', 'Notes (2)': 'b' });
  });

  it('fills missing values with empty strings', () => {
    const table = buildExportTable([{}], [{ key: 'phone', label: '' }]);
    expect(table.headers).toEqual(['phone']);
    expect(table.data).toEqual([{ phone: '' }]);
  });
});
