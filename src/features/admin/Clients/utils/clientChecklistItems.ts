import { sanitizeCarePlanDocumentLink } from '@api/types/carePlanDocumentLink.dto';
import {
  CLIENT_OTHER_CHECKLIST_CATEGORY,
  CLIENT_OTHER_CHECKLIST_CATEGORY_COLOR,
  isOtherChecklistCategory
} from '@features/Caregiver/NewShift/utils/carePlanLabelUtils';
import {
  applyLegacyCarePlanTiming,
  validateCarePlanTiming,
  type CarePlanTimingError
} from '@helper/carePlanTiming';

import { stableStringify } from './clientChecklistChangeUtils';

import type { CarePlanItemFormRow } from '../components/CarePlanFrequencyEditor';

/**
 * Client Checklist tab: converts the Care Supports Checklist between the API
 * shape (`carePlanLabels` of `GET/PUT /patient/:id/checklist-items`) and the
 * rows edited on the tab (care supports + client-specific "Other" items).
 */

/** API carePlanLabels may be legacy strings or `{ label, actionable?, frequency? }` objects. */
export const parseCarePlanLabelText = (entry: unknown): string => {
  if (typeof entry === 'string') return entry.trim();
  if (entry && typeof entry === 'object' && 'label' in entry) {
    return String((entry as { label?: unknown }).label ?? '').trim();
  }
  return String(entry ?? '').trim();
};

const CARE_PLAN_ITEM_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const isCarePlanItemUuid = (id: unknown): id is string =>
  typeof id === 'string' && CARE_PLAN_ITEM_UUID_RE.test(id);

export const ensureCarePlanItemId = (id: unknown): string =>
  isCarePlanItemUuid(id) ? id : crypto.randomUUID();

const DEFAULT_CATEGORY_COLOR = '#DCFCE7';

const parseChecklistRow = (item: unknown, i: number): CarePlanItemFormRow => {
  if (item && typeof item === 'object' && 'label' in item) {
    // Rows saved before structured timing may only carry free-text timing;
    // read them in the structured shape the API derives (and saves) for them.
    const o = applyLegacyCarePlanTiming(
      item as {
        id?: string;
        label?: unknown;
        frequencyKind?: CarePlanItemFormRow['frequencyKind'];
        intervalHours?: number;
        timesPerDay?: number;
        intervalDays?: number | null;
        dayOfWeek?: number | null;
        commentRequired?: boolean;
        noteRequired?: boolean;
        timeRequired?: boolean;
        commentHelpText?: string | null;
        timeHelpText?: string | null;
        category?: string;
        categoryColor?: string | null;
        frequency?: string;
        documentLink?: CarePlanItemFormRow['documentLink'];
      }
    );
    const frequencyKind = o.frequencyKind ?? 'ONCE_PER_SHIFT';
    return {
      id: o.id ?? `cp-${i}`,
      label: parseCarePlanLabelText(o.label),
      actionable: true,
      frequencyKind,
      intervalHours: o.intervalHours,
      timesPerDay: o.timesPerDay,
      ...(frequencyKind === 'EVERY_X_DAYS' && o.intervalDays != null
        ? { intervalDays: o.intervalDays }
        : {}),
      ...(frequencyKind === 'WEEKLY' && o.dayOfWeek != null
        ? { dayOfWeek: o.dayOfWeek }
        : {}),
      commentRequired: o.commentRequired ?? o.noteRequired ?? false,
      timeRequired: o.timeRequired ?? false,
      commentHelpText: o.commentHelpText?.trim() || null,
      timeHelpText: o.timeHelpText?.trim() || null,
      category: String(o.category || 'CHECKLIST').toUpperCase(),
      categoryColor: o.categoryColor ?? null,
      // Free-text timing is never edited or saved again.
      frequency: '',
      documentLink: sanitizeCarePlanDocumentLink(o.documentLink)
    };
  }
  const label = parseCarePlanLabelText(item);
  return {
    id: typeof item === 'string' ? `cp-${i}-${label}` : `cp-${i}`,
    label,
    actionable: true,
    frequencyKind: 'ONCE_PER_SHIFT',
    commentRequired: false,
    timeRequired: false,
    commentHelpText: null,
    timeHelpText: null,
    category: 'CHECKLIST',
    categoryColor: DEFAULT_CATEGORY_COLOR,
    frequency: ''
  };
};

/** Splits stored checklist items into the tab's care-supports and "Other" rows. */
export function parseClientChecklistRows(rawLabels: unknown): {
  carePlanItems: CarePlanItemFormRow[];
  otherChecklistItems: CarePlanItemFormRow[];
} {
  const rows = (Array.isArray(rawLabels) ? rawLabels : [])
    .map(parseChecklistRow)
    .filter((row) => row.label.length > 0);
  return {
    carePlanItems: rows.filter((row) => !isOtherChecklistCategory(row.category)),
    otherChecklistItems: rows.filter((row) =>
      isOtherChecklistCategory(row.category)
    )
  };
}

type BuildOptions = {
  /** Category key → System Settings colour, snapshotted on save. */
  categoryColorByKey?: ReadonlyMap<string, string>;
  /**
   * Gives every item a UUID (needed by the API). Off when only comparing
   * rows, so non-UUID ids do not count as a change.
   */
  ensureIds?: boolean;
};

/** Builds `carePlanLabels` for `PUT /patient/:id/checklist-items`. */
export function buildClientChecklistLabels(
  carePlanItems: readonly CarePlanItemFormRow[] | undefined,
  otherChecklistItems: readonly CarePlanItemFormRow[] | undefined,
  { categoryColorByKey, ensureIds = true }: BuildOptions = {}
) {
  const mapRow = (c: CarePlanItemFormRow) => {
    const documentLink = sanitizeCarePlanDocumentLink(c.documentLink);
    const category = (c.category ?? 'CHECKLIST').toUpperCase();
    return {
      id: ensureIds ? ensureCarePlanItemId(c.id) : c.id,
      label: parseCarePlanLabelText(c.label),
      actionable: true,
      frequencyKind: c.frequencyKind ?? 'ONCE_PER_SHIFT',
      ...(c.frequencyKind === 'EVERY_N_HOURS' && c.intervalHours != null
        ? { intervalHours: c.intervalHours }
        : {}),
      ...(c.frequencyKind === 'N_TIMES_PER_DAY' && c.timesPerDay != null
        ? { timesPerDay: c.timesPerDay }
        : {}),
      ...(c.frequencyKind === 'EVERY_X_DAYS' && c.intervalDays != null
        ? { intervalDays: c.intervalDays }
        : {}),
      ...(c.frequencyKind === 'WEEKLY' && c.dayOfWeek != null
        ? { dayOfWeek: c.dayOfWeek }
        : {}),
      commentRequired: c.commentRequired ?? false,
      timeRequired: c.timeRequired ?? false,
      ...(c.commentHelpText?.trim()
        ? { commentHelpText: c.commentHelpText.trim() }
        : {}),
      ...(c.timeHelpText?.trim() ? { timeHelpText: c.timeHelpText.trim() } : {}),
      category,
      categoryColor:
        categoryColorByKey?.get(category) ??
        c.categoryColor ??
        DEFAULT_CATEGORY_COLOR,
      ...(documentLink ? { documentLink } : {})
    };
  };

  return [
    ...(carePlanItems ?? [])
      .filter((c) => parseCarePlanLabelText(c.label))
      .map(mapRow),
    ...(otherChecklistItems ?? [])
      .filter((c) => parseCarePlanLabelText(c.label))
      .map((c) => ({
        ...mapRow({
          ...c,
          category: CLIENT_OTHER_CHECKLIST_CATEGORY,
          categoryColor: CLIENT_OTHER_CHECKLIST_CATEGORY_COLOR
        }),
        category: CLIENT_OTHER_CHECKLIST_CATEGORY,
        categoryColor: CLIENT_OTHER_CHECKLIST_CATEGORY_COLOR
      }))
  ];
}

/**
 * First checklist row whose structured timing is invalid (e.g. "Every X days"
 * without a whole number of days, or a free-text timing), or null when all
 * rows can be saved. The API rejects the whole save for such a row.
 */
export function findInvalidChecklistTiming(
  rows: readonly CarePlanItemFormRow[] | undefined
): { row: CarePlanItemFormRow; error: CarePlanTimingError } | null {
  for (const row of rows ?? []) {
    if (!parseCarePlanLabelText(row.label)) continue;
    const error = validateCarePlanTiming(row);
    if (error) return { row, error };
  }
  return null;
}

/** Comparable key of the tab's rows; equal keys mean nothing to save. */
export function clientChecklistRowsKey(
  carePlanItems: readonly CarePlanItemFormRow[] | undefined,
  otherChecklistItems: readonly CarePlanItemFormRow[] | undefined,
  customOptions: readonly string[] = []
): string {
  return stableStringify({
    labels: buildClientChecklistLabels(carePlanItems, otherChecklistItems, {
      ensureIds: false
    }),
    customOptions
  });
}

/** Stored items with one item's document link replaced (or removed). */
export function withChecklistItemDocumentLink(
  storedLabels: readonly unknown[],
  itemId: string,
  documentLink: CarePlanItemFormRow['documentLink'] | null
): unknown[] {
  return storedLabels.map((item) =>
    item &&
    typeof item === 'object' &&
    (item as { id?: unknown }).id === itemId
      ? { ...(item as Record<string, unknown>), documentLink: documentLink ?? null }
      : item
  );
}

/** Whether an item id is already stored (so the per-item endpoints can address it). */
export function isStoredChecklistItem(
  storedLabels: readonly unknown[],
  itemId: string
): boolean {
  return storedLabels.some(
    (item) =>
      Boolean(item) &&
      typeof item === 'object' &&
      (item as { id?: unknown }).id === itemId
  );
}
