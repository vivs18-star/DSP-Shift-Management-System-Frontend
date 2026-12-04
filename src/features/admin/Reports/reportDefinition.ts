import {
  DEFAULT_REPORT_SOURCE,
  type ReportColumnRef,
  type ReportDefinition,
  type ReportRunColumnDTO,
  type ReportSourceDTO,
  type ReportSourceKey
} from '@api/types/savedReport.dto';

/** Legacy saved reports have no `source`; the API treats them as SHIFTS. */
export const resolveSourceKey = (
  definition: Pick<ReportDefinition, 'source'> | null | undefined
): ReportSourceKey => definition?.source ?? DEFAULT_REPORT_SOURCE;

/** Starter columns per dataset (keys match the API's static field list). */
const DEFAULT_COLUMN_KEYS: Record<ReportSourceKey, string[]> = {
  SHIFTS: [
    'startedAt',
    'dspName',
    'clientName',
    'clockIn',
    'clockOut',
    'duration',
    'address',
    'status'
  ],
  CLIENTS: ['clientName', 'phone', 'address', 'county', 'status'],
  DSPS: ['dspName', 'email', 'phone', 'city', 'status']
};

const DEFAULT_COLUMN_LABELS: Record<string, string> = {
  startedAt: 'Date',
  dspName: 'DSP',
  clientName: 'Client',
  clockIn: 'Clock In',
  clockOut: 'Clock Out',
  duration: 'Duration',
  address: 'Location',
  status: 'Status'
};

/** Fields that can be used to group results, per dataset. */
export const GROUPABLE_FIELDS: Record<ReportSourceKey, string[]> = {
  SHIFTS: ['startedAt', 'dspName', 'clientName', 'status', 'address'],
  CLIENTS: ['status', 'county', 'school'],
  DSPS: ['status', 'city', 'state', 'county']
};

/** Filters the API applies for each dataset. */
export type ReportFilterSupport = {
  dsp: boolean;
  client: boolean;
  /** Field used for the date range filter. */
  dateField: string | null;
  /** DSP and Client selection must be made before running (Shifts only). */
  requiresPeople: boolean;
};

export const FILTER_SUPPORT: Record<ReportSourceKey, ReportFilterSupport> = {
  SHIFTS: {
    dsp: true,
    client: true,
    dateField: 'startedAt',
    requiresPeople: true
  },
  CLIENTS: {
    dsp: false,
    client: true,
    dateField: 'createdAt',
    requiresPeople: false
  },
  DSPS: {
    dsp: true,
    client: false,
    dateField: 'createdAt',
    requiresPeople: false
  }
};

export const getFilterSupport = (
  definition: Pick<ReportDefinition, 'source'>
): ReportFilterSupport => FILTER_SUPPORT[resolveSourceKey(definition)];

/**
 * A fresh definition for a dataset. Columns come from the catalog when it is
 * loaded (so labels and permissions match the API), else from the defaults.
 */
export const defaultDefinitionForSource = (
  sourceKey: ReportSourceKey = DEFAULT_REPORT_SOURCE,
  catalog: ReportSourceDTO[] = []
): ReportDefinition => {
  const wanted = DEFAULT_COLUMN_KEYS[sourceKey] ?? [];
  const source = catalog.find((item) => item.key === sourceKey);
  const columns: ReportColumnRef[] = source
    ? wanted
        .map((key) => source.fields.find((field) => field.key === key))
        .filter((field): field is NonNullable<typeof field> => Boolean(field))
        .map((field) => ({ key: field.key, label: field.label }))
    : wanted.map((key) => ({
        key,
        label: DEFAULT_COLUMN_LABELS[key] ?? key
      }));
  return {
    source: sourceKey,
    columns:
      columns.length > 0
        ? columns
        : (source?.fields ?? [])
            .slice(0, 5)
            .map((field) => ({ key: field.key, label: field.label })),
    filters: [],
    sort: [],
    groupBy: []
  };
};

/** Mirrors the API: dashboard columns must be columns of the report. */
export const sanitizeDashboardColumnKeys = (
  keys: string[] | undefined,
  definition: Pick<ReportDefinition, 'columns'>
): string[] => {
  const allowed = new Set(definition.columns.map((column) => column.key));
  return [...new Set(keys ?? [])].filter((key) => allowed.has(key));
};

/** Comparable form of a definition, used to detect unsaved changes. */
export const definitionSignature = (definition: ReportDefinition): string =>
  JSON.stringify({
    source: resolveSourceKey(definition),
    columns: definition.columns.map((column) => column.key),
    filters: definition.filters ?? [],
    sort: definition.sort ?? [],
    groupBy: definition.groupBy ?? [],
    search: definition.search?.trim() || ''
  });

/**
 * Builds the export table: one header per selected column, in order. Labels
 * that repeat (e.g. a care-plan field named like a static field) get a suffix
 * so their values do not overwrite each other.
 */
export const buildExportTable = (
  rows: Record<string, string>[],
  columns: ReportRunColumnDTO[]
): { headers: string[]; data: Record<string, string>[] } => {
  const seen = new Map<string, number>();
  const headers = columns.map((column) => {
    const base = (column.label || column.key).trim() || column.key;
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return count === 1 ? base : `${base} (${count})`;
  });
  const data = rows.map((row) =>
    Object.fromEntries(
      columns.map((column, index) => [
        headers[index],
        `${row[column.key] ?? ''}`
      ])
    )
  );
  return { headers, data };
};
