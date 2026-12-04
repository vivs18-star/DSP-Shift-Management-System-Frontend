import { describe, expect, it } from 'vitest';

import {
  buildBulkImportFormData,
  buildBulkImportParams,
  canCommitBulkImport,
  validateBulkImportFiles
} from '@api/utils/bulkImport';

import type { BulkImportReport } from '@api/types/bulkImport.dto';

const csv = (name = 'dsp.csv', size = 10) =>
  new File(['x'.repeat(size)], name, { type: 'text/csv' });

const report = (overrides: Partial<BulkImportReport> = {}): BulkImportReport => ({
  entity: 'dsp',
  dryRun: true,
  totalRows: 2,
  valid: 1,
  created: 0,
  skipped: 0,
  failed: 1,
  warnings: [],
  rows: [],
  ...overrides
});

describe('buildBulkImportFormData', () => {
  it('sends the CSV as `file` and each document under `documents`', () => {
    const file = csv();
    const docA = new File(['a'], 'id.pdf');
    const docB = new File(['b'], 'cpr.pdf');
    const formData = buildBulkImportFormData(file, [docA, docB]);

    expect(formData.get('file')).toBeInstanceOf(File);
    expect((formData.get('file') as File).name).toBe('dsp.csv');
    expect(
      formData.getAll('documents').map((doc) => (doc as File).name)
    ).toEqual(['id.pdf', 'cpr.pdf']);
  });
});

describe('buildBulkImportParams', () => {
  it('always sends dryRun', () => {
    expect(buildBulkImportParams({ entity: 'client', dryRun: true })).toEqual({
      dryRun: 'true'
    });
    expect(buildBulkImportParams({ entity: 'client', dryRun: false })).toEqual({
      dryRun: 'false'
    });
  });

  it('sends sendInvites only for DSPs and responsible parties', () => {
    expect(
      buildBulkImportParams({ entity: 'dsp', dryRun: false, sendInvites: true })
    ).toEqual({ dryRun: 'false', sendInvites: 'true' });
    expect(
      buildBulkImportParams({
        entity: 'responsible-party',
        dryRun: false,
        sendInvites: true
      })
    ).toEqual({ dryRun: 'false', sendInvites: 'true' });
    expect(
      buildBulkImportParams({
        entity: 'care-coordinator',
        dryRun: false,
        sendInvites: true
      })
    ).toEqual({ dryRun: 'false' });
  });
});

describe('validateBulkImportFiles', () => {
  it('requires a CSV', () => {
    expect(validateBulkImportFiles(null, [])).toBe('csvRequired');
    expect(
      validateBulkImportFiles(new File(['x'], 'list.pdf', { type: 'application/pdf' }), [])
    ).toBe('csvType');
    expect(validateBulkImportFiles(csv(), [])).toBeNull();
  });

  it('enforces the backend document limits', () => {
    const docs = Array.from({ length: 101 }, (_, i) => new File(['d'], `${i}.pdf`));
    expect(validateBulkImportFiles(csv(), docs)).toBe('tooManyDocuments');

    const big = new File(['d'], 'big.pdf');
    Object.defineProperty(big, 'size', { value: 25 * 1024 * 1024 + 1 });
    expect(validateBulkImportFiles(csv(), [big])).toBe('fileTooLarge');
  });
});

describe('canCommitBulkImport', () => {
  it('allows the real import only after a dry run with valid rows', () => {
    expect(canCommitBulkImport(null)).toBe(false);
    expect(canCommitBulkImport(report())).toBe(true);
    expect(canCommitBulkImport(report({ valid: 0 }))).toBe(false);
    expect(canCommitBulkImport(report({ dryRun: false, created: 1 }))).toBe(
      false
    );
  });
});
