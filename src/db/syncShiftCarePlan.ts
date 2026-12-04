import { shiftCarePlanRepository } from '@api/repositories/shiftCarePlan';
import { isAxiosError } from 'axios';

import { secureDB } from '@/db/secureDataBase';
import { isValidVisitUuid } from '@/helper';
import {
  extractApiErrorMessage,
  isImmutableSnapshotConflict
} from '@/helper/permanentSyncRejection';

import {
  ITEM_STORE,
  SNAPSHOT_STORE,
  deleteLocalCarePlanForVisit,
  getUnsyncedShiftCarePlanItems,
  getUnsyncedSnapshots,
  markShiftCarePlanItemSynced,
  markSnapshotSynced,
  saveShiftCarePlanItemsLocal,
  saveSnapshotLocal,
  type LocalShiftCarePlanItem,
  type LocalShiftCarePlanSnapshot
} from './shiftCarePlan';
import { buildSnapshotBulkPayload } from './shiftCarePlanBulkPayload';

import type { VisitSnapshotResponse } from '@api/types/shiftCarePlan.dto';

export { buildSnapshotBulkPayload };

function isSectionSummaryRejection(err: unknown): boolean {
  return /does not use one summary|section summary/i.test(
    extractApiErrorMessage(err)
  );
}

async function adoptServerSnapshotForVisit(visitId: string): Promise<boolean> {
  try {
    const res = await shiftCarePlanRepository.getSnapshotForVisit(visitId);
    const serverData = res.data?.data as VisitSnapshotResponse | undefined;
    if (!serverData?.snapshot) {
      // Keep unsynced local checklist work — empty server is often a race,
      // not proof the visit has no care plan.
      const localUnsynced = (await getUnsyncedShiftCarePlanItems()).filter(
        (item) => item.visitId === visitId
      );
      const localUnsyncedSnapshots = (await getUnsyncedSnapshots()).filter(
        (snapshot) => snapshot.visitId === visitId
      );
      if (localUnsynced.length > 0 || localUnsyncedSnapshots.length > 0) {
        console.warn(
          '[syncShiftCarePlan] Server snapshot empty; keeping unsynced local care plan',
          visitId
        );
        return false;
      }
      await deleteLocalCarePlanForVisit(visitId);
      return true;
    }

    await deleteLocalCarePlanForVisit(visitId);
    await saveSnapshotLocal({ ...serverData.snapshot, synced: 1 });
    if (serverData.items?.length) {
      await saveShiftCarePlanItemsLocal(
        serverData.items.map((item) => ({ ...item, synced: 1 as const }))
      );
    }
    return true;
  } catch (err) {
    if (isAxiosError(err) && err.response?.status === 404) {
      const localUnsynced = (await getUnsyncedShiftCarePlanItems()).filter(
        (item) => item.visitId === visitId
      );
      const localUnsyncedSnapshots = (await getUnsyncedSnapshots()).filter(
        (snapshot) => snapshot.visitId === visitId
      );
      // Visit truly gone → drop local. Transient 404 with local work → keep it.
      if (localUnsynced.length > 0 || localUnsyncedSnapshots.length > 0) {
        console.warn(
          '[syncShiftCarePlan] Snapshot 404 with unsynced local data; keeping local',
          visitId
        );
        return false;
      }
      await deleteLocalCarePlanForVisit(visitId);
      return true;
    }
    console.error('[syncShiftCarePlan] Failed to adopt server snapshot', err);
    return false;
  }
}

export async function syncPendingShiftCarePlanData(): Promise<boolean> {
  const unsyncedItems = await getUnsyncedShiftCarePlanItems();
  const unsyncedSnapshots = await getUnsyncedSnapshots();

  const snapshotIds = new Set<string>([
    ...unsyncedItems.map((item) => item.snapshotId),
    ...unsyncedSnapshots.map((snapshot) => snapshot.id)
  ]);

  if (!snapshotIds.size) return true;

  try {
    const allSnapshots =
      await secureDB.getAll<LocalShiftCarePlanSnapshot>(SNAPSHOT_STORE);
    const allItems = await secureDB.getAll<LocalShiftCarePlanItem>(ITEM_STORE);

    for (const snapshotId of snapshotIds) {
      const snapshot =
        allSnapshots.find((row) => row.id === snapshotId) ??
        unsyncedSnapshots.find((row) => row.id === snapshotId);
      if (!snapshot) continue;
      if (!isValidVisitUuid(snapshot.visitId)) continue;

      const items = allItems.filter((item) => item.snapshotId === snapshotId);
      if (!items.length) continue;

      try {
        let res: Awaited<
          ReturnType<typeof shiftCarePlanRepository.bulkUpsertSnapshot>
        >;
        try {
          res = await shiftCarePlanRepository.bulkUpsertSnapshot(
            buildSnapshotBulkPayload(snapshot, items)
          );
        } catch (err) {
          // The server decides one-summary categories at snapshot creation;
          // if an offline guess differed, resend without section summaries
          // rather than blocking the items forever.
          if (!isSectionSummaryRejection(err)) throw err;
          res = await shiftCarePlanRepository.bulkUpsertSnapshot(
            buildSnapshotBulkPayload(
              { ...snapshot, sectionSummaries: null },
              items
            )
          );
        }
        if (res.data?.success === false) {
          const message = extractApiErrorMessage(
            new Error(
              typeof res.data?.message === 'string'
                ? res.data.message
                : 'Snapshot bulk upsert failed'
            )
          );
          if (
            isImmutableSnapshotConflict(new Error(message)) &&
            (await adoptServerSnapshotForVisit(snapshot.visitId))
          ) {
            continue;
          }
          throw new Error(message || 'Snapshot bulk upsert failed');
        }

        await markSnapshotSynced(snapshot.id);
        // Adopt the server's one-summary categories / summaries (additive
        // fields on the local snapshot row).
        const serverRow = res.data?.data?.snapshot;
        if (serverRow && serverRow.oneSummaryCategories !== undefined) {
          await saveSnapshotLocal({
            ...snapshot,
            oneSummaryCategories: serverRow.oneSummaryCategories ?? null,
            sectionSummaries:
              serverRow.sectionSummaries ?? snapshot.sectionSummaries ?? null,
            synced: 1
          });
        }
        for (const item of items) {
          await markShiftCarePlanItemSynced(item.id);
        }
      } catch (err) {
        if (
          isImmutableSnapshotConflict(err) &&
          (await adoptServerSnapshotForVisit(snapshot.visitId))
        ) {
          continue;
        }
        if (isAxiosError(err) && err.response?.status === 404) {
          const hasLocalWork = items.some((item) => item.synced === 0);
          if (hasLocalWork || snapshot.synced === 0) {
            console.warn(
              '[syncShiftCarePlan] Bulk upsert 404 with unsynced local data; keeping local',
              snapshot.visitId
            );
            return false;
          }
          // Visit gone — drop local poison so sync can proceed.
          await deleteLocalCarePlanForVisit(snapshot.visitId);
          continue;
        }
        throw err;
      }
    }

    return true;
  } catch (e) {
    console.error('[syncShiftCarePlan]', e);
    return false;
  }
}
