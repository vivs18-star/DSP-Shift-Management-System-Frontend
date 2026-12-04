import type { DspFormTemplateListItem } from '@features/admin/FormBuilder/api/types';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const hasId = (value: unknown): boolean =>
  isRecord(value) && typeof value.id === 'string' && value.id.length > 0;

/**
 * `GET /form-template/my-forms` is the only data the DSP Forms page renders.
 * Any malformed payload (non-array `data`, rows without a template or a
 * published version) used to throw during render and take the whole page down.
 * Keep only rows the list can actually show.
 */
export function normalizeDspFormList(raw: unknown): DspFormTemplateListItem[] {
  let rows: unknown[] = [];
  if (Array.isArray(raw)) {
    rows = raw;
  } else if (isRecord(raw)) {
    // An array spread into an object (`{0: row, 1: row}`) still holds the rows.
    rows = Object.values(raw);
  }

  return rows.filter(
    (row): row is DspFormTemplateListItem =>
      isRecord(row) && hasId(row.template) && hasId(row.publishedVersion)
  );
}
