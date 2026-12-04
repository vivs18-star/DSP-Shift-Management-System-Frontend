import { SHIFT_STATUS } from '@constant/index';
import { mergeServerVisitIntoLocal } from '@features/Caregiver/NewShift/utils/visitMergePolicy';
import { downloadVisitImages } from '@helper/downloadImages';

import { deleteMany, putItems } from '@/db';
import { secureDB } from '@/db/secureDataBase';
import { syncLogger } from '@/db/syncLogger';
import { NewShiftSchemaType, StoredShift, UpdatedShiftType } from '@/types';

const normalizeVisitForLocal = (item: StoredShift): NewShiftSchemaType => {
  const nonDraftStatuses = [
    SHIFT_STATUS.RUNNING,
    SHIFT_STATUS.COMPLETED,
    SHIFT_STATUS.PENDING_CLOCKIN,
    SHIFT_STATUS.IN_REVIEW,
    SHIFT_STATUS.CANCELLED,
    SHIFT_STATUS.APPROVED,
    SHIFT_STATUS.REJECTED
  ] as string[];

  if (item.status && nonDraftStatuses.includes(item.status)) {
    return { ...item, draft: false };
  }

  const isDraft =
    item.draft === true ||
    item.draft === 1 ||
    item.status === SHIFT_STATUS.DRAFT;

  return {
    ...item,
    draft: isDraft,
    ...(item.status === SHIFT_STATUS.DRAFT || isDraft
      ? { status: SHIFT_STATUS.DRAFT, draft: true }
      : {})
  };
};

const VITE_IND_DB_TABLE = import.meta.env.VITE_IND_DB_TABLE || 'visits';

/**
 * Merge a (possibly sparse) server visit over an existing local row without
 * wiping documentation/geo fields the payload omitted.
 */
function mergeDefinedServerFields(
  existing: NewShiftSchemaType,
  serverItem: NewShiftSchemaType
): NewShiftSchemaType {
  const merged: Record<string, unknown> = { ...existing };
  for (const [key, value] of Object.entries(serverItem)) {
    if (value !== undefined) {
      merged[key] = value;
    }
  }
  return normalizeVisitForLocal(merged as StoredShift);
}

async function upsertItems(items: NewShiftSchemaType[]) {
  for (const item of items) {
    const { patient, filePaths, ...rest } = item;
    const files = await downloadVisitImages(
      filePaths?.filter((f) => f !== undefined) || []
    );

    const localItem = normalizeVisitForLocal({
      ...rest,
      image: files,
      clientName: `${patient?.firstName || ''} ${patient?.lastName || ''}`,
      clientId: patient?.id,
      filePaths,
      synced: 1
    });
    try {
      if (item.id !== undefined) {
        const existing = await secureDB.get<NewShiftSchemaType>(
          VITE_IND_DB_TABLE,
          item.id
        );
        if (existing) {
          if (existing.synced === 0) {
            // Tiered merge: apply server lifecycle (Tier 1) while preserving
            // local documentation edits (Tier 2 LWW). No longer skip entirely.
            const { merged } = mergeServerVisitIntoLocal(existing, localItem);
            await secureDB.put(
              VITE_IND_DB_TABLE,
              normalizeVisitForLocal(merged as StoredShift),
              item.id
            );

            syncLogger.info({
              phase: 'merge',
              visitId: String(item.id),
              message: 'Tiered merge applied to unsynced visit',
              conflictType: 'tier1-server-wins',
              meta: {
                localStatus: existing.status,
                serverStatus: localItem.status,
                mergedStatus: merged.status
              }
            });
            continue;
          }

          // Synced local row: merge so sparse list payloads don't wipe geo/docs.
          await secureDB.put(
            VITE_IND_DB_TABLE,
            mergeDefinedServerFields(existing, localItem),
            item.id
          );
        } else {
          await secureDB.add(VITE_IND_DB_TABLE, localItem);
        }
      } else {
        await secureDB.add(VITE_IND_DB_TABLE, localItem);
      }
    } catch (error) {
      console.error('Error upserting item:', item.id, error);
    }
  }
}

/**
 * Sync manager handles both initial and incremental sync
 * @param userShifts - Object containing modifiedVisits and deletedVisits
 * @param isInitialSync - If true, clears the store before inserting (safe for first sync)
 */
export const syncManager = async (
  userShifts: UpdatedShiftType,
  isInitialSync: boolean = false
) => {
  try {
    const { modifiedVisits, deletedVisits } = userShifts;
    if (isInitialSync) {
      const allItems =
        await secureDB.getAll<NewShiftSchemaType>(VITE_IND_DB_TABLE);
      const unsyncedItems = allItems.filter((item) => item.synced === 0);
      if (unsyncedItems.length > 0) {
        if (modifiedVisits && modifiedVisits.length > 0) {
          await upsertItems(modifiedVisits);
        }
      } else {
        if (modifiedVisits && modifiedVisits.length > 0) {
          await putItems(modifiedVisits);
        }
      }
    } else {
      if (modifiedVisits && modifiedVisits.length > 0) {
        await upsertItems(modifiedVisits);
      }
    }

    const deletedIds =
      deletedVisits
        ?.map((v) => v.id)
        .filter((id): id is string => id !== undefined) || [];

    if (deletedIds.length > 0) {
      const syncedDeleteIds = [];
      for (const id of deletedIds) {
        const existing = await secureDB.get<NewShiftSchemaType>(
          VITE_IND_DB_TABLE,
          id
        );
        if (!existing || existing.synced !== 0) {
          syncedDeleteIds.push(id);
        }
      }

      if (syncedDeleteIds.length > 0) {
        await deleteMany(syncedDeleteIds);
      }
    }
  } catch (error) {
    console.error('Error in syncManager:', error);
    throw error;
  }
};
