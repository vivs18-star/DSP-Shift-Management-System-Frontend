import {
  buildCategorySettingsMap,
  isOneSummaryCategory,
  normalizeCareCategoryKey,
  resolveCarePlanItemRequirements,
  resolveStatusOptionForItem,
  type CarePlanCategorySettings
} from '@constant/carePlanCategorySettings';

import type { ShiftCarePlanItemDTO } from '@api/types/shiftCarePlan.dto';

function isCategorySettingsMap(
  value: unknown
): value is Map<string, CarePlanCategorySettings> {
  return value instanceof Map;
}

function effectiveRequirements(
  item: ShiftCarePlanItemDTO,
  categorySettingsByKey?: Map<string, CarePlanCategorySettings>
) {
  // Guard: callers must not pass this as a bare `.some(fn)` callback — Array
  // methods supply the index as the 2nd arg, which is truthy and not a Map.
  if (isCategorySettingsMap(categorySettingsByKey)) {
    return resolveCarePlanItemRequirements(item, categorySettingsByKey);
  }

  // SKIPPED items no longer require comments (simplified checkbox workflow)
  const commentRequired = item.commentRequired ?? false;

  return {
    commentRequired,
    timeRequired: Boolean(item.timeRequired)
  };
}

/**
 * Returns items that are marked as required but are not checked (completed).
 */
export function getUncheckedRequiredItems(
  items: ShiftCarePlanItemDTO[]
): ShiftCarePlanItemDTO[] {
  return items.filter(
    (item) =>
      item.isRequired === true &&
      item.status !== 'COMPLETED' &&
      item.status !== 'SKIPPED'
  );
}

/**
 * Returns true if any required items are not completed/checked.
 */
export function hasUncheckedRequiredItems(
  items: ShiftCarePlanItemDTO[]
): boolean {
  return getUncheckedRequiredItems(items).length > 0;
}

/**
 * Pending is incomplete only when the category's Pending status has
 * "Do not accept without change" enabled. Without category settings, keep the
 * legacy rule (Pending blocks clock-out).
 */
function isPendingIncompleteForCategory(
  item: ShiftCarePlanItemDTO,
  categorySettingsByKey?: Map<string, CarePlanCategorySettings>
): boolean {
  if (!isCategorySettingsMap(categorySettingsByKey)) {
    return true;
  }
  const pendingOpt = resolveStatusOptionForItem(
    item.category,
    'PENDING',
    categorySettingsByKey
  );
  return pendingOpt?.requireChange === true;
}

export function isShiftCarePlanItemIncomplete(
  item: ShiftCarePlanItemDTO,
  categorySettingsByKey?: Map<string, CarePlanCategorySettings>,
  oneSummaryCategories?: readonly string[] | null
): boolean {
  // Required items that are not checked (PENDING) are incomplete
  if (item.isRequired === true && item.status === 'PENDING') {
    return true;
  }
  
  if (item.status === 'PENDING') {
    return isPendingIncompleteForCategory(item, categorySettingsByKey);
  }
  // "One Summary for Entire Section": items are checkbox-only; the note lives
  // in the section summary (see getCategoriesMissingSectionSummary).
  if (
    Array.isArray(oneSummaryCategories) &&
    isOneSummaryCategory(oneSummaryCategories, item.category)
  ) {
    return false;
  }
  const { commentRequired, timeRequired } = effectiveRequirements(
    item,
    categorySettingsByKey
  );
  const comment = (item.comment ?? '').trim();
  // Skipped items no longer require comments (simplified checkbox workflow)
  // They just need a timestamp which is auto-filled
  if (item.status === 'SKIPPED') {
    return false;
  }
  if (commentRequired && !comment) return true;
  if (timeRequired && !item.completedAt) return true;
  return false;
}

export type ShiftCarePlanSectionSummaryState = {
  /** Category keys using "One Summary for Entire Section" for this shift. */
  oneSummaryCategories: readonly string[];
  /** Section summaries keyed by category key (e.g. { CHECKLIST: '...' }). */
  sectionSummaries?: Record<string, string> | null;
};

/**
 * One-summary categories that still need a section summary: at least one item
 * is COMPLETED and requires a note, but the section summary is blank.
 * Mirrors the API's categoriesMissingSectionSummary.
 */
export function getCategoriesMissingSectionSummary(
  items: ShiftCarePlanItemDTO[],
  sectionState?: ShiftCarePlanSectionSummaryState | null,
  categorySettingsByKey?: Map<string, CarePlanCategorySettings>
): string[] {
  const categories = sectionState?.oneSummaryCategories;
  if (!Array.isArray(categories) || categories.length === 0) return [];
  const summaries = new Map<string, string>();
  for (const [key, value] of Object.entries(
    sectionState?.sectionSummaries ?? {}
  )) {
    if (typeof value === 'string') {
      summaries.set(normalizeCareCategoryKey(key), value.trim());
    }
  }
  const missing = new Set<string>();
  for (const item of items) {
    if (!isOneSummaryCategory(categories, item.category)) continue;
    if (item.status !== 'COMPLETED') continue;
    const { commentRequired } = effectiveRequirements(
      item,
      categorySettingsByKey
    );
    if (!commentRequired) continue;
    const key = normalizeCareCategoryKey(item.category);
    if (!summaries.get(key)) missing.add(key);
  }
  return [...missing].sort();
}

export function areShiftCarePlanItemsIncomplete(
  items: ShiftCarePlanItemDTO[],
  categorySettingsByKey?: Map<string, CarePlanCategorySettings>,
  sectionState?: ShiftCarePlanSectionSummaryState | null
): boolean {
  const oneSummaryCategories = sectionState?.oneSummaryCategories;
  if (
    items.some((item) =>
      isShiftCarePlanItemIncomplete(
        item,
        categorySettingsByKey,
        oneSummaryCategories
      )
    )
  ) {
    return true;
  }
  return (
    getCategoriesMissingSectionSummary(
      items,
      sectionState,
      categorySettingsByKey
    ).length > 0
  );
}

export function areShiftCarePlanItemsIncompleteFromLookup(
  items: ShiftCarePlanItemDTO[],
  categoryLookupRows: Array<{ metadata?: { key?: string } | null }> | undefined
): boolean {
  return areShiftCarePlanItemsIncomplete(
    items,
    buildCategorySettingsMap(categoryLookupRows)
  );
}
