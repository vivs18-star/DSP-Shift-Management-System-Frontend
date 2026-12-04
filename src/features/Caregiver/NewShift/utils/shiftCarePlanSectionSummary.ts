import {
  isOneSummaryCategory,
  normalizeCareCategoryKey
} from '@constant/carePlanCategorySettings';

import type { ShiftCarePlanSnapshotDTO } from '@api/types/shiftCarePlan.dto';

export type SectionSummaryRow = {
  /** Normalized category key (e.g. CHECKLIST). */
  category: string;
  summary: string;
};

/**
 * Non-blank section summaries of a snapshot for its "One Summary for Entire
 * Section" categories, sorted by category key. Used by reports/visit details.
 */
export function buildSectionSummaryRows(
  snapshot:
    | Pick<ShiftCarePlanSnapshotDTO, 'oneSummaryCategories' | 'sectionSummaries'>
    | null
    | undefined
): SectionSummaryRow[] {
  const summaries = snapshot?.sectionSummaries;
  if (!summaries || typeof summaries !== 'object') return [];
  const rows = new Map<string, string>();
  for (const [rawKey, value] of Object.entries(summaries)) {
    if (typeof value !== 'string') continue;
    const text = value.trim();
    if (!text) continue;
    const category = normalizeCareCategoryKey(rawKey);
    if (!isOneSummaryCategory(snapshot?.oneSummaryCategories, category)) {
      continue;
    }
    rows.set(category, text);
  }
  return [...rows.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([category, summary]) => ({ category, summary }));
}
