import { describe, expect, it } from 'vitest';

import {
  buildeXPRESCsv,
  filterExportRows,
  getMappedDestination,
  moveColumnRelative,
  synthesizeColumnLayout,
  eXPRES_CODES,
  type ColumnLayoutItem,
  type ExportRow
} from './eXPRESPoC';

const row: ExportRow = {
  visitId: 'visit-1',
  rowType: 'service',
  clientId: 'client-1',
  clientName: 'Alex Morgan',
  date: '2026-08-24',
  dspId: 'dsp-1',
  dspName: 'Jordan Lee',
  externalValue: 'R3',
  internalValue: '3:1 Support',
  units: 4
};

describe('Oregon eXPRES proof of concept', () => {
  it('uses the requested external-to-internal value names', () => {
    expect(eXPRES_CODES).toEqual([
      { code: 'ZC', internalValue: '2:1 Same Agency' },
      { code: 'ZE', internalValue: '2:1 Separate Agencies' },
      { code: 'NA', internalValue: '1:1' },
      { code: 'WE', internalValue: 'Community Mileage' },
      { code: 'WD', internalValue: 'To/From Work Mileage' },
      { code: 'R3', internalValue: '3:1 Support' },
      { code: 'RB', internalValue: '1:2 Support' }
    ]);
  });

  it('resolves a saved external code to its document destination', () => {
    expect(
      getMappedDestination('R3', {
        'service-code': 'R3',
        'mileage-code': 'WE'
      })
    ).toBe('Service code');
    expect(getMappedDestination('NA', { 'service-code': 'R3' })).toBe('');
  });

  it('uses saved field mappings in the downloaded CSV', () => {
    const csv = buildeXPRESCsv([row], {
      'service-code': 'R3',
      'mileage-code': 'WE'
    });

    expect(csv).toContain('"Service code","Mileage code"');
    expect(csv).toContain(
      '"Alex Morgan","2026-08-24","Jordan Lee","R3","3:1 Support","4","R3",""'
    );
  });

  it('builds CSV from an ordered column layout including GPS', () => {
    const csv = buildeXPRESCsv([{ ...row, gpsIn: '45.5, -122.6' }], {
      columnLayout: [
        { id: 'date', kind: 'data', field: 'date' },
        { id: 'client', kind: 'data', field: 'client' },
        { id: 'gpsIn', kind: 'data', field: 'gpsIn' },
        {
          id: 'service-code',
          kind: 'expres',
          label: 'Service code',
          code: 'R3'
        }
      ]
    });

    expect(csv).toContain('"Date of service","Client","GPS In","Service code"');
    expect(csv).toContain('"2026-08-24","Alex Morgan","45.5, -122.6","R3"');
  });

  it('synthesizes legacy mappings into a column layout', () => {
    const layout = synthesizeColumnLayout({
      'service-code': 'ZC'
    });
    expect(layout.some((column) => column.kind === 'data')).toBe(true);
    expect(
      layout.find(
        (column) => column.kind === 'expres' && column.id === 'service-code'
      )
    ).toMatchObject({ code: 'ZC', label: 'Service code' });
  });

  it('keeps explicit null codes instead of falling back to fieldMappings', () => {
    const layout = synthesizeColumnLayout({ 'service-code': 'ZC' }, [
      {
        id: 'service-code',
        kind: 'expres',
        label: 'Service code',
        code: null
      }
    ]);
    expect(layout.find((column) => column.id === 'service-code')).toMatchObject(
      { code: null }
    );
  });

  it('combines client, DSP, and inclusive date filters', () => {
    const rows: ExportRow[] = [
      row,
      { ...row, date: '2026-08-25', dspId: 'dsp-2', dspName: 'Taylor Kim' },
      {
        ...row,
        clientId: 'client-2',
        clientName: 'Jamie Rivera',
        date: '2026-08-26'
      }
    ];

    expect(
      filterExportRows(rows, {
        clientId: 'client-1',
        dspId: 'dsp-1',
        startDate: '2026-08-24',
        endDate: '2026-08-24'
      })
    ).toEqual([row]);
  });

  it('escapes spreadsheet values safely', () => {
    const csv = buildeXPRESCsv([{ ...row, clientName: 'Morgan, "Alex"' }], {
      'service-code': 'R3'
    });

    expect(csv).toContain('"Morgan, ""Alex"""');
  });

  it('reorders columns before/after a target when dragging down', () => {
    const columns: ColumnLayoutItem[] = [
      { id: 'a', kind: 'data', field: 'client' },
      { id: 'b', kind: 'data', field: 'date' },
      { id: 'c', kind: 'data', field: 'dsp' },
      { id: 'd', kind: 'data', field: 'units' }
    ];

    expect(
      moveColumnRelative(columns, 'a', 'd', 'before').map((column) => column.id)
    ).toEqual(['b', 'c', 'a', 'd']);
    expect(
      moveColumnRelative(columns, 'a', 'd', 'after').map((column) => column.id)
    ).toEqual(['b', 'c', 'd', 'a']);
    expect(
      moveColumnRelative(columns, 'd', 'a', 'after').map((column) => column.id)
    ).toEqual(['a', 'd', 'b', 'c']);
  });
});
