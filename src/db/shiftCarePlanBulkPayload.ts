import {
  isOneSummaryCategory,
  normalizeCareCategoryKey
} from '@constant/carePlanCategorySettings';

import type {
  LocalShiftCarePlanItem,
  LocalShiftCarePlanSnapshot
} from './shiftCarePlan';
import type { BulkUpsertSnapshotPayload } from '@api/types/shiftCarePlan.dto';

/**
 * `sectionSummaries` for the bulk-upsert body: keys normalized, blanks sent
 * as null (clears the server copy). Text for a category that does not use
 * "One Summary for Entire Section" is never sent — the API would reject the
 * whole upsert.
 */
function sectionSummariesForPayload(
  snapshot: LocalShiftCarePlanSnapshot
): Record<string, string | null> | undefined {
  const summaries = snapshot.sectionSummaries;
  if (!summaries || typeof summaries !== 'object') return undefined;
  const out: Record<string, string | null> = {};
  for (const [rawKey, value] of Object.entries(summaries)) {
    if (!rawKey.trim() || typeof value !== 'string') continue;
    const key = normalizeCareCategoryKey(rawKey);
    const text = value.trim();
    if (text && !isOneSummaryCategory(snapshot.oneSummaryCategories, key)) {
      continue;
    }
    out[key] = text || null;
  }
  return Object.keys(out).length ? out : undefined;
}

export function buildSnapshotBulkPayload(
  snapshot: LocalShiftCarePlanSnapshot,
  items: LocalShiftCarePlanItem[]
): BulkUpsertSnapshotPayload {
  const sectionSummaries = sectionSummariesForPayload(snapshot);
  return {
    id: snapshot.id,
    visitId: snapshot.visitId,
    clientId: snapshot.clientId,
    sourceCarePlanLabelsHash: snapshot.sourceCarePlanLabelsHash,
    ...(snapshot.sourceCarePlanVersion
      ? { sourceCarePlanVersion: snapshot.sourceCarePlanVersion }
      : {}),
    ...(sectionSummaries ? { sectionSummaries } : {}),
    items: items.map((item) => ({
      id: item.id,
      snapshotId: item.snapshotId,
      visitId: item.visitId,
      clientId: item.clientId,
      sourceLabelKey: item.sourceLabelKey,
      label: item.label,
      frequencyKind: item.frequencyKind,
      ...(item.intervalHours != null
        ? { intervalHours: item.intervalHours }
        : {}),
      ...(item.timesPerDay != null ? { timesPerDay: item.timesPerDay } : {}),
      ...(item.frequencyKind === 'EVERY_X_DAYS' && item.intervalDays != null
        ? { intervalDays: item.intervalDays }
        : {}),
      ...(item.frequencyKind === 'WEEKLY' && item.dayOfWeek != null
        ? { dayOfWeek: item.dayOfWeek }
        : {}),
      commentRequired: item.commentRequired,
      timeRequired: item.timeRequired ?? false,
      isRequired: item.isRequired === true,
      ...(item.commentHelpText?.trim()
        ? { commentHelpText: item.commentHelpText.trim() }
        : {}),
      ...(item.timeHelpText?.trim()
        ? { timeHelpText: item.timeHelpText.trim() }
        : {}),
      category: item.category ?? 'CHECKLIST',
      categoryColor: item.categoryColor ?? null,
      status: item.status,
      ...(item.completedAt ? { completedAt: item.completedAt } : {}),
      ...(item.completedByUserId
        ? { completedByUserId: item.completedByUserId }
        : {}),
      comment: item.comment ?? '',
      ...(item.aiFlags !== undefined ? { aiFlags: item.aiFlags } : {}),
      clientUpdatedAt: item.clientUpdatedAt
    }))
  };
}
