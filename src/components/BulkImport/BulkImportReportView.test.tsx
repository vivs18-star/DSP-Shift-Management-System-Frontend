// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import '@/i18n';

import BulkImportReportView from './BulkImportReportView';

import type { BulkImportReport } from '@api/types/bulkImport.dto';

afterEach(cleanup);

const dryRunReport: BulkImportReport = {
  entity: 'dsp',
  dryRun: true,
  totalRows: 3,
  valid: 1,
  created: 0,
  skipped: 1,
  failed: 1,
  warnings: ['Unknown column "legacyId" was ignored'],
  rows: [
    {
      row: 2,
      status: 'valid',
      identifier: 'jane@example.com',
      errors: [],
      warnings: []
    },
    {
      row: 3,
      status: 'skipped',
      identifier: 'sam@example.com',
      errors: [],
      warnings: ['A record with sam@example.com already exists; row skipped']
    },
    {
      row: 4,
      status: 'error',
      identifier: null,
      errors: ['email must be an email'],
      warnings: []
    }
  ]
};

describe('BulkImportReportView', () => {
  it('shows the dry-run summary, file warnings and per-row messages verbatim', () => {
    render(<BulkImportReportView report={dryRunReport} />);

    expect(screen.getByText('Validation report')).toBeTruthy();
    expect(
      screen.getByTestId('bulk-import-stat-valid').textContent
    ).toContain('1');
    expect(
      screen.getByTestId('bulk-import-stat-failed').textContent
    ).toContain('1');
    expect(
      screen.getByText('Unknown column "legacyId" was ignored')
    ).toBeTruthy();
    expect(screen.getByText('email must be an email')).toBeTruthy();
    expect(
      screen.getByText(
        'A record with sam@example.com already exists; row skipped'
      )
    ).toBeTruthy();
    expect(screen.getByText('1 row(s) are ready to import.')).toBeTruthy();
    expect(screen.getByTestId('bulk-import-row-2')).toBeTruthy();
  });

  it('filters to rows with errors or warnings', () => {
    render(<BulkImportReportView report={dryRunReport} />);

    fireEvent.click(
      screen.getByLabelText('Show only rows with errors or warnings')
    );

    expect(screen.queryByTestId('bulk-import-row-2')).toBeNull();
    expect(screen.getByTestId('bulk-import-row-3')).toBeTruthy();
    expect(screen.getByTestId('bulk-import-row-4')).toBeTruthy();
  });

  it('shows created counts for a committed import', () => {
    render(
      <BulkImportReportView
        report={{
          ...dryRunReport,
          dryRun: false,
          valid: 0,
          created: 1,
          rows: [
            {
              row: 2,
              status: 'created',
              identifier: 'jane@example.com',
              id: 'u-1',
              documentsAttached: 2,
              errors: [],
              warnings: []
            }
          ]
        }}
      />
    );

    expect(screen.getByText('Import results')).toBeTruthy();
    expect(
      screen.getByTestId('bulk-import-stat-created').textContent
    ).toContain('1');
    expect(screen.queryByTestId('bulk-import-stat-valid')).toBeNull();
    expect(screen.getByText('2 document(s) attached')).toBeTruthy();
  });
});
