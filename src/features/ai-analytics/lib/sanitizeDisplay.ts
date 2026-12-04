const UUID_PATTERN =
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/gi;

/** Column keys that should never appear in admin-facing analytics tables. */
export const isHiddenAnalyticsColumn = (column: string): boolean => {
  const key = column.trim().toLowerCase();
  if (!key) return true;
  if (key === 'id' || key === 'uuid' || key === 'org_id' || key === 'organization_id') {
    return true;
  }
  if (key.endsWith('_id')) return true;
  if (key.endsWith('_uuid') || key.includes('uuid')) return true;
  if (key === 'reference_id' || key === 'conversation_id') return true;
  return false;
};

export const looksLikeUuid = (value: unknown): boolean => {
  if (value == null) return false;
  return UUID_PATTERN.test(String(value).trim());
};

/** Remove UUIDs from narrative text shown to admins. */
export const redactUuidsFromText = (text: string): string =>
  text.replace(UUID_PATTERN, '[hidden]').replace(/\s+\[hidden\]/g, '').trim();

export const formatDisplayCellValue = (value: unknown): string => {
  if (value == null || value === '') return '—';
  const text = String(value);
  if (looksLikeUuid(text)) return '—';
  return text;
};

export const sanitizeTableBlock = (
  columns: string[],
  rows: unknown[][]
): { columns: string[]; rows: unknown[][] } => {
  const visibleIndices = columns
    .map((col, index) => ({ col: String(col), index }))
    .filter(({ col }) => !isHiddenAnalyticsColumn(col))
    .map(({ index }) => index);

  if (!visibleIndices.length) {
    return { columns: [], rows: [] };
  }

  const sanitizedColumns = visibleIndices.map((index) => columns[index]);
  const sanitizedRows = rows.map((row) => {
    if (!Array.isArray(row)) return [];
    return visibleIndices.map((index) => formatDisplayCellValue(row[index]));
  });

  return { columns: sanitizedColumns, rows: sanitizedRows };
};
