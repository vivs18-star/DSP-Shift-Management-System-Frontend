import { describe, expect, it } from 'vitest';

import { hasRequiredReportFilters } from './reportFilters';

import type { ReportDefinition } from '@api/types/savedReport.dto';

const base = (): ReportDefinition => ({
  source: 'SHIFTS',
  columns: [{ key: 'startedAt', label: 'Date' }]
});

describe('hasRequiredReportFilters', () => {
  it('treats empty DSP and Client as not chosen', () => {
    expect(hasRequiredReportFilters(base())).toEqual({
      dsp: false,
      client: false
    });
    expect(
      hasRequiredReportFilters({
        ...base(),
        filters: [
          { field: 'dspName', op: 'in', value: [] },
          { field: 'clientName', op: 'in', value: [''] }
        ]
      })
    ).toEqual({ dsp: false, client: false });
  });

  it('accepts All DSP and All Clients', () => {
    expect(
      hasRequiredReportFilters({
        ...base(),
        filters: [
          { field: 'dspName', op: 'in', value: ['all'] },
          { field: 'clientName', op: 'in', value: ['all'] }
        ]
      })
    ).toEqual({ dsp: true, client: true });
  });

  it('accepts specific DSP and Client ids', () => {
    expect(
      hasRequiredReportFilters({
        ...base(),
        filters: [
          { field: 'dspName', op: 'in', value: ['dsp-1'] },
          { field: 'clientName', op: 'in', value: ['client-1'] }
        ]
      })
    ).toEqual({ dsp: true, client: true });
  });

  it('does not require a date range', () => {
    expect(
      hasRequiredReportFilters({
        ...base(),
        filters: [
          { field: 'dspName', op: 'in', value: ['all'] },
          { field: 'clientName', op: 'in', value: ['all'] }
        ]
      })
    ).toEqual({ dsp: true, client: true });
  });

  it('treats legacy definitions without a source as Shifts', () => {
    expect(
      hasRequiredReportFilters({
        columns: [{ key: 'startedAt', label: 'Date' }]
      })
    ).toEqual({ dsp: false, client: false });
  });

  it('does not require DSP or Client for the Clients and DSPs datasets', () => {
    expect(
      hasRequiredReportFilters({
        source: 'CLIENTS',
        columns: [{ key: 'clientName' }]
      })
    ).toEqual({ dsp: true, client: true });
    expect(
      hasRequiredReportFilters({
        source: 'DSPS',
        columns: [{ key: 'dspName' }]
      })
    ).toEqual({ dsp: true, client: true });
  });
});
