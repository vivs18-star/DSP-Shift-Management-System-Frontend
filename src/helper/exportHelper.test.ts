import { describe, expect, it } from 'vitest';

import {
  buildCsvContent,
  buildExcelXmlContent,
  escapeCsvCell
} from './exportHelper';

const rows = [
  {
    Date: '10/01/2026',
    DSP: 'Jane Doe',
    Notes: 'Gave meds, 2pm'
  },
  {
    Date: '10/02/2026',
    DSP: 'John Smith',
    Notes: 'Line, with comma'
  }
];

describe('exportHelper', () => {
  it('puts each field in its own CSV column and prefixes a UTF-8 BOM', () => {
    const csv = buildCsvContent(rows);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    const lines = csv.replace(/^\uFEFF/, '').split('\r\n');
    expect(lines[0]).toBe('"Date","DSP","Notes"');
    expect(lines[1]).toBe('"10/01/2026","Jane Doe","Gave meds, 2pm"');
    expect(lines[2]).toBe('"10/02/2026","John Smith","Line, with comma"');
  });

  it('honors an explicit header order so later fields stay in their own columns', () => {
    const csv = buildCsvContent(rows, ['DSP', 'Date', 'Notes']);
    const header = csv.replace(/^\uFEFF/, '').split('\r\n')[0];
    expect(header).toBe('"DSP","Date","Notes"');
  });

  it('emits one SpreadsheetML cell per field so Excel does not collapse into column A', () => {
    const xml = buildExcelXmlContent(rows);
    expect(xml).toContain('progid="Excel.Sheet"');
    expect(xml.match(/<Cell>/g)?.length).toBe(9);
    expect(xml).toContain('<Data ss:Type="String">Date</Data>');
    expect(xml).toContain('<Data ss:Type="String">DSP</Data>');
    expect(xml).toContain('<Data ss:Type="String">Notes</Data>');
    expect(xml).toContain('<Data ss:Type="String">Gave meds, 2pm</Data>');
  });

  it('quotes commas inside CSV cells', () => {
    expect(escapeCsvCell('a,b')).toBe('"a,b"');
  });
});
