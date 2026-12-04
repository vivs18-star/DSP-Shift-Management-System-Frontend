export interface eXPRESCode {
  code: string;
  internalValue: string;
}

export interface ExportRow {
  visitId: string;
  rowType: 'service' | 'mileage';
  clientId: string;
  clientName: string;
  date: string;
  dspId: string;
  dspName: string;
  externalValue: string;
  internalValue: string;
  units: number;
  gpsIn?: string;
  gpsOut?: string;
  clockIn?: string;
  clockOut?: string;
}

export interface ExportFilters {
  clientId?: string;
  dspId?: string;
  startDate?: string;
  endDate?: string;
}

export const eXPRES_CODES: eXPRESCode[] = [
  { code: 'ZC', internalValue: '2:1 Same Agency' },
  { code: 'ZE', internalValue: '2:1 Separate Agencies' },
  { code: 'NA', internalValue: '1:1' },
  { code: 'WE', internalValue: 'Community Mileage' },
  { code: 'WD', internalValue: 'To/From Work Mileage' },
  { code: 'R3', internalValue: '3:1 Support' },
  { code: 'RB', internalValue: '1:2 Support' }
];

export const DATA_FIELDS = [
  { id: 'client', label: 'Client' },
  { id: 'date', label: 'Date of service' },
  { id: 'dsp', label: 'DSP' },
  { id: 'externalValue', label: 'External Value' },
  { id: 'internalValue', label: 'Internal Value' },
  { id: 'units', label: 'Units' },
  { id: 'gpsIn', label: 'GPS In' },
  { id: 'gpsOut', label: 'GPS Out' },
  { id: 'clockIn', label: 'Clock In' },
  { id: 'clockOut', label: 'Clock Out' }
] as const;

export type DataFieldId = (typeof DATA_FIELDS)[number]['id'];

export type ColumnLayoutItem =
  | { id: string; kind: 'data'; field: DataFieldId }
  | { id: string; kind: 'expres'; label: string; code: string | null };

/** @deprecated Prefer column layout. Kept for legacy tests. */
export const TEMPLATE_FIELDS = [
  { id: 'service-code', label: 'Service code' },
  { id: 'secondary-code', label: 'Secondary code' },
  { id: 'mileage-code', label: 'Mileage code' }
] as const;

const LEGACY_EXPRES_FIELD_LABELS: Record<string, string> = {
  'service-code': 'Service code',
  'secondary-code': 'Secondary code',
  'mileage-code': 'Mileage code'
};

const LEGACY_DATA_COLUMNS: ColumnLayoutItem[] = [
  { id: 'client', kind: 'data', field: 'client' },
  { id: 'date', kind: 'data', field: 'date' },
  { id: 'dsp', kind: 'data', field: 'dsp' },
  { id: 'externalValue', kind: 'data', field: 'externalValue' },
  { id: 'internalValue', kind: 'data', field: 'internalValue' },
  { id: 'units', kind: 'data', field: 'units' }
];

export const DEFAULT_COLUMN_LAYOUT: ColumnLayoutItem[] = [
  ...LEGACY_DATA_COLUMNS,
  { id: 'gpsIn', kind: 'data', field: 'gpsIn' },
  { id: 'gpsOut', kind: 'data', field: 'gpsOut' },
  {
    id: 'service-code',
    kind: 'expres',
    label: 'Service code',
    code: null
  },
  {
    id: 'secondary-code',
    kind: 'expres',
    label: 'Secondary code',
    code: null
  },
  {
    id: 'mileage-code',
    kind: 'expres',
    label: 'Mileage code',
    code: null
  }
];

const escapeCsvValue = (value: string | number) =>
  `"${String(value).replace(/"/g, '""')}"`;

export const filterExportRows = (rows: ExportRow[], filters: ExportFilters) =>
  rows.filter(
    (row) =>
      (!filters.clientId || row.clientId === filters.clientId) &&
      (!filters.dspId || row.dspId === filters.dspId) &&
      (!filters.startDate || row.date >= filters.startDate) &&
      (!filters.endDate || row.date <= filters.endDate)
  );

export const getDataFieldLabel = (field: DataFieldId) =>
  DATA_FIELDS.find((item) => item.id === field)?.label ?? field;

export const getColumnLabel = (column: ColumnLayoutItem) => {
  if (column.kind === 'data') return getDataFieldLabel(column.field);
  return column.label.trim() || column.id;
};

export const fieldMappingsFromColumnLayout = (
  columnLayout: ColumnLayoutItem[]
): Record<string, string> =>
  Object.fromEntries(
    columnLayout
      .filter(
        (column): column is Extract<ColumnLayoutItem, { kind: 'expres' }> =>
          column.kind === 'expres' && Boolean(column.code)
      )
      .map((column) => [column.id, column.code as string])
  );

export const synthesizeColumnLayout = (
  fieldMappings: Record<string, string> = {},
  columnLayout?: ColumnLayoutItem[] | null
): ColumnLayoutItem[] => {
  if (columnLayout?.length) {
    return columnLayout.map((column) =>
      column.kind === 'data'
        ? { id: column.id, kind: 'data', field: column.field }
        : {
            id: column.id,
            kind: 'expres',
            label:
              column.label ||
              LEGACY_EXPRES_FIELD_LABELS[column.id] ||
              column.id,
            // Prefer explicit layout code (including null = cleared).
            code:
              column.code !== undefined
                ? column.code
                : (fieldMappings[column.id] ?? null)
          }
    );
  }

  const expresColumns = Object.entries(fieldMappings).map(([id, code]) => ({
    id,
    kind: 'expres' as const,
    label: LEGACY_EXPRES_FIELD_LABELS[id] ?? id,
    code
  }));

  if (!expresColumns.length) {
    return DEFAULT_COLUMN_LAYOUT.map((column) => ({ ...column }));
  }

  return [
    ...LEGACY_DATA_COLUMNS.map((column) => ({ ...column })),
    ...expresColumns
  ];
};

export const getMappedDestination = (
  externalValue: string,
  mappingsOrLayout: Record<string, string> | ColumnLayoutItem[]
) => {
  const columnLayout = Array.isArray(mappingsOrLayout)
    ? mappingsOrLayout
    : synthesizeColumnLayout(mappingsOrLayout);
  const match = columnLayout.find(
    (column) => column.kind === 'expres' && column.code === externalValue
  );
  return match ? getColumnLabel(match) : '';
};

const resolveColumnValue = (
  row: ExportRow,
  column: ColumnLayoutItem
): string | number => {
  if (column.kind === 'expres') {
    return column.code && column.code === row.externalValue
      ? row.externalValue
      : '';
  }

  switch (column.field) {
    case 'client':
      return row.clientName;
    case 'date':
      return row.date;
    case 'dsp':
      return row.dspName;
    case 'externalValue':
      return row.externalValue;
    case 'internalValue':
      return row.internalValue;
    case 'units':
      return row.units;
    case 'gpsIn':
      return row.gpsIn ?? '';
    case 'gpsOut':
      return row.gpsOut ?? '';
    case 'clockIn':
      return row.clockIn ?? '';
    case 'clockOut':
      return row.clockOut ?? '';
    default:
      return '';
  }
};

type CsvLayoutInput =
  | Record<string, string>
  | ColumnLayoutItem[]
  | {
      fieldMappings?: Record<string, string>;
      columnLayout?: ColumnLayoutItem[] | null;
    };

const isLayoutOptions = (
  value: CsvLayoutInput
): value is {
  fieldMappings?: Record<string, string>;
  columnLayout?: ColumnLayoutItem[] | null;
} =>
  !!value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  ('fieldMappings' in value || 'columnLayout' in value);

export const buildeXPRESCsv = (
  rows: ExportRow[],
  mappingsOrLayout: CsvLayoutInput
) => {
  const columnLayout = Array.isArray(mappingsOrLayout)
    ? synthesizeColumnLayout({}, mappingsOrLayout)
    : isLayoutOptions(mappingsOrLayout)
      ? synthesizeColumnLayout(
          mappingsOrLayout.fieldMappings ?? {},
          mappingsOrLayout.columnLayout
        )
      : synthesizeColumnLayout(mappingsOrLayout);

  const header = columnLayout.map((column) => getColumnLabel(column));

  return [
    header.map(escapeCsvValue).join(','),
    ...rows.map((row) =>
      columnLayout
        .map((column) => resolveColumnValue(row, column))
        .map(escapeCsvValue)
        .join(',')
    )
  ].join('\n');
};

export const createExpresColumn = (
  label = 'Destination',
  code: string | null = null
): ColumnLayoutItem => ({
  id: `expres-${crypto.randomUUID()}`,
  kind: 'expres',
  label,
  code
});

export const createDataColumn = (field: DataFieldId): ColumnLayoutItem => ({
  id: field,
  kind: 'data',
  field
});

export const moveColumn = (
  columns: ColumnLayoutItem[],
  fromIndex: number,
  toIndex: number
): ColumnLayoutItem[] => {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= columns.length ||
    toIndex >= columns.length ||
    fromIndex === toIndex
  ) {
    return columns;
  }
  const next = [...columns];
  const [item] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, item);
  return next;
};

/** Insert `sourceId` before or after `targetId` (stable when dragging down). */
export const moveColumnRelative = (
  columns: ColumnLayoutItem[],
  sourceId: string,
  targetId: string,
  place: 'before' | 'after'
): ColumnLayoutItem[] => {
  if (sourceId === targetId) return columns;
  const fromIndex = columns.findIndex((column) => column.id === sourceId);
  if (fromIndex < 0) return columns;
  const next = [...columns];
  const [item] = next.splice(fromIndex, 1);
  let insertIndex = next.findIndex((column) => column.id === targetId);
  if (insertIndex < 0) return columns;
  if (place === 'after') insertIndex += 1;
  next.splice(insertIndex, 0, item);
  return next;
};
