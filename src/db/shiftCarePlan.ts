import { secureDB } from '@/db/secureDataBase';

import type {
  ShiftCarePlanItemDTO,
  ShiftCarePlanSnapshotDTO
} from '@api/types/shiftCarePlan.dto';

const SNAPSHOT_STORE = 'shiftCarePlanSnapshots';
const ITEM_STORE = 'shiftCarePlanItems';
const PRIOR_CACHE_STORE = 'shiftCarePlanPriorCache';

export type LocalShiftCarePlanSnapshot = ShiftCarePlanSnapshotDTO & {
  synced: 0 | 1;
};

export type LocalShiftCarePlanItem = ShiftCarePlanItemDTO & {
  synced: 0 | 1;
};

export async function saveSnapshotLocal(
  snapshot: LocalShiftCarePlanSnapshot
): Promise<void> {
  await secureDB.put(SNAPSHOT_STORE, snapshot, snapshot.id);
}

export async function saveShiftCarePlanItemsLocal(
  items: LocalShiftCarePlanItem[]
): Promise<void> {
  for (const item of items) {
    await secureDB.put(ITEM_STORE, item, item.id);
  }
}

export async function getSnapshotByVisitId(
  visitId: string
): Promise<LocalShiftCarePlanSnapshot | null> {
  const all = await secureDB.getAll<LocalShiftCarePlanSnapshot>(SNAPSHOT_STORE);
  return all.find((s) => s.visitId === visitId) ?? null;
}

export async function getItemsByVisitId(
  visitId: string
): Promise<LocalShiftCarePlanItem[]> {
  const all = await secureDB.getAll<LocalShiftCarePlanItem>(ITEM_STORE);
  return all.filter((i) => i.visitId === visitId);
}

export async function updateShiftCarePlanItemLocal(
  item: LocalShiftCarePlanItem
): Promise<void> {
  await secureDB.put(ITEM_STORE, item, item.id);
}

export async function deleteShiftCarePlanItemsLocal(
  ids: string[]
): Promise<void> {
  if (!ids.length) return;
  await secureDB.deleteMany(ITEM_STORE, ids);
}

/** Drop local snapshot + items for a visit so server truth can be re-cached. */
export async function deleteLocalCarePlanForVisit(
  visitId: string
): Promise<void> {
  if (!visitId) return;

  const snapshots =
    await secureDB.getAll<LocalShiftCarePlanSnapshot>(SNAPSHOT_STORE);
  const snapshotIds: string[] = [];
  for (const snapshot of snapshots) {
    if (snapshot.visitId !== visitId) continue;
    snapshotIds.push(snapshot.id);
    await secureDB.delete(SNAPSHOT_STORE, snapshot.id);
  }

  const items = await secureDB.getAll<LocalShiftCarePlanItem>(ITEM_STORE);
  const itemIds = items
    .filter(
      (item) =>
        item.visitId === visitId || snapshotIds.includes(item.snapshotId)
    )
    .map((item) => item.id);
  if (itemIds.length) {
    await secureDB.deleteMany(ITEM_STORE, itemIds);
  }
}

export async function getUnsyncedSnapshots(): Promise<
  LocalShiftCarePlanSnapshot[]
> {
  const all = await secureDB.getAll<LocalShiftCarePlanSnapshot>(SNAPSHOT_STORE);
  return all.filter((s) => s.synced === 0);
}

export async function getUnsyncedShiftCarePlanItems(): Promise<
  LocalShiftCarePlanItem[]
> {
  const all = await secureDB.getAll<LocalShiftCarePlanItem>(ITEM_STORE);
  return all.filter((i) => i.synced === 0);
}

export async function markSnapshotSynced(id: string): Promise<void> {
  const row = await secureDB.get<LocalShiftCarePlanSnapshot>(
    SNAPSHOT_STORE,
    id
  );
  if (!row) return;
  await secureDB.put(SNAPSHOT_STORE, { ...row, synced: 1 }, id);
}

export async function markShiftCarePlanItemSynced(id: string): Promise<void> {
  const row = await secureDB.get<LocalShiftCarePlanItem>(ITEM_STORE, id);
  if (!row) return;
  await secureDB.put(ITEM_STORE, { ...row, synced: 1 }, id);
}

/** After offline visit sync, re-key snapshot rows from local visit id to server UUID. */
export async function remapShiftCarePlanVisitId(
  oldVisitId: string,
  newVisitId: string
): Promise<void> {
  if (!oldVisitId || !newVisitId || oldVisitId === newVisitId) return;

  const snapshots =
    await secureDB.getAll<LocalShiftCarePlanSnapshot>(SNAPSHOT_STORE);
  for (const snapshot of snapshots) {
    if (snapshot.visitId !== oldVisitId) continue;
    await secureDB.put(
      SNAPSHOT_STORE,
      { ...snapshot, visitId: newVisitId, synced: 0 },
      snapshot.id
    );
  }

  const items = await secureDB.getAll<LocalShiftCarePlanItem>(ITEM_STORE);
  for (const item of items) {
    if (item.visitId !== oldVisitId) continue;
    await secureDB.put(
      ITEM_STORE,
      { ...item, visitId: newVisitId, synced: 0 as const },
      item.id
    );
  }
}

export async function cachePriorItemsForClient(
  clientId: string,
  items: ShiftCarePlanItemDTO[]
): Promise<void> {
  await secureDB.put(
    PRIOR_CACHE_STORE,
    { clientId, items, cachedAt: new Date().toISOString() },
    clientId
  );
}

export async function getCachedPriorItems(
  clientId: string
): Promise<ShiftCarePlanItemDTO[]> {
  const row = await secureDB.get<{
    clientId: string;
    items: ShiftCarePlanItemDTO[];
  }>(PRIOR_CACHE_STORE, clientId);
  return row?.items ?? [];
}

export { SNAPSHOT_STORE, ITEM_STORE, PRIOR_CACHE_STORE };
