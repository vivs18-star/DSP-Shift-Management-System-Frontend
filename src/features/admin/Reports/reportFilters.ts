import { getFilterSupport } from './reportDefinition';

import type {
  ReportDefinition,
  ReportFilter
} from '@api/types/savedReport.dto';

const listValues = (filter?: ReportFilter): string[] => {
  if (!filter) return [];
  if (Array.isArray(filter.value)) {
    return filter.value.map((item) => `${item ?? ''}`.trim()).filter(Boolean);
  }
  const value = `${filter.value ?? ''}`.trim();
  return value ? [value] : [];
};

export const getDefinitionFilter = (
  definition: ReportDefinition,
  field: string
): ReportFilter | undefined =>
  definition.filters?.find((filter) => filter.field === field);

/**
 * DSP and Client selections are required for the Shifts dataset only; the
 * Clients and DSPs datasets run without them.
 */
export const hasRequiredReportFilters = (
  definition: ReportDefinition
): {
  dsp: boolean;
  client: boolean;
} => {
  if (!getFilterSupport(definition).requiresPeople) {
    return { dsp: true, client: true };
  }
  const dsp = listValues(getDefinitionFilter(definition, 'dspName'));
  const client = listValues(getDefinitionFilter(definition, 'clientName'));
  return {
    dsp: dsp.length > 0,
    client: client.length > 0
  };
};
