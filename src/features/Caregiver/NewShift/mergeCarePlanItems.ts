import type { ShiftCarePlanItemDTO } from '@api/types/shiftCarePlan.dto';

function pickPreferredItem(
  a: ShiftCarePlanItemDTO,
  b: ShiftCarePlanItemDTO
): ShiftCarePlanItemDTO {
  const aPending = a.status === 'PENDING';
  const bPending = b.status === 'PENDING';
  if (aPending !== bPending) {
    return aPending ? b : a;
  }

  const aTs = new Date(a.clientUpdatedAt).getTime();
  const bTs = new Date(b.clientUpdatedAt).getTime();

  if (aTs > bTs) return a;
  if (bTs > aTs) return b;

  const aComment = (a.comment ?? '').trim();
  const bComment = (b.comment ?? '').trim();
  if (aComment && !bComment) return a;
  if (bComment && !aComment) return b;

  const aUnsynced = 'synced' in a && (a as { synced?: number }).synced === 0;
  return aUnsynced ? a : b;
}

/**
 * Collapse accidental duplicates for the same care-plan label.
 * N_TIMES_PER_DAY may legitimately have multiple rows (up to timesPerDay).
 */
export function dedupeCarePlanItemsByLabel(
  items: ShiftCarePlanItemDTO[]
): ShiftCarePlanItemDTO[] {
  const byLabel = new Map<string, ShiftCarePlanItemDTO[]>();

  for (const item of items) {
    const key = item.sourceLabelKey || item.id;
    const group = byLabel.get(key) ?? [];
    group.push(item);
    byLabel.set(key, group);
  }

  const result: ShiftCarePlanItemDTO[] = [];
  for (const group of byLabel.values()) {
    if (group.length === 1) {
      result.push(group[0]);
      continue;
    }

    const kind = group[0].frequencyKind ?? 'ONCE_PER_SHIFT';
    if (kind === 'N_TIMES_PER_DAY') {
      const max = Math.max(1, group[0].timesPerDay ?? 1);
      const sorted = [...group].sort(
        (a, b) =>
          new Date(b.clientUpdatedAt).getTime() -
          new Date(a.clientUpdatedAt).getTime()
      );
      result.push(...sorted.slice(0, max));
      continue;
    }

    result.push(group.reduce((best, item) => pickPreferredItem(best, item)));
  }

  return result.sort((a, b) => a.label.localeCompare(b.label));
}

/**
 * Rekey local items to use server-canonical IDs. When a server item exists with
 * the same sourceLabelKey as a local item (but different UUID), adopt the server
 * ID so subsequent PATCH/AI calls use the ID the server knows.
 */
function rekeyLocalToServerIds(
  localItems: ShiftCarePlanItemDTO[],
  serverItems: ShiftCarePlanItemDTO[]
): ShiftCarePlanItemDTO[] {
  const serverByLabel = new Map<string, ShiftCarePlanItemDTO>();
  for (const item of serverItems) {
    if (item.sourceLabelKey) {
      serverByLabel.set(item.sourceLabelKey, item);
    }
  }

  return localItems.map((localItem) => {
    if (!localItem.sourceLabelKey) return localItem;
    const serverMatch = serverByLabel.get(localItem.sourceLabelKey);
    if (!serverMatch || serverMatch.id === localItem.id) return localItem;
    // Adopt server ID to prevent "item not found" errors
    return { ...localItem, id: serverMatch.id };
  });
}

export function mergeCarePlanItems(
  localItems: ShiftCarePlanItemDTO[],
  serverItems: ShiftCarePlanItemDTO[]
): ShiftCarePlanItemDTO[] {
  const merged = new Map<string, ShiftCarePlanItemDTO>();

  for (const item of serverItems) {
    merged.set(item.id, item);
  }

  // Rekey local IDs to server-canonical IDs before merging
  const rekeyedLocal = rekeyLocalToServerIds(localItems, serverItems);

  for (const item of rekeyedLocal) {
    const existing = merged.get(item.id);
    if (!existing) {
      merged.set(item.id, item);
      continue;
    }
    merged.set(item.id, pickPreferredItem(item, existing));
  }

  return dedupeCarePlanItemsByLabel(Array.from(merged.values()));
}
