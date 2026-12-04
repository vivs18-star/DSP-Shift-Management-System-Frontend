// db.ts
import {
  NotificationIDBSchema,
  NotificationDTO
} from '@api/types/notification.dto';
import { isNumericString } from '@api/utils/checkNumeric';
import { SHIFT_STATUS } from '@constant/index';
import { downloadVisitImages } from '@helper/downloadImages';

import { secureDB } from '@/db/secureDataBase';
import { mapWithConcurrency } from '@/helper/mapWithConcurrency';
import { NewShiftSchemaType, StoredShift } from '@/types/index';

const VITE_IND_DB_TABLE = import.meta.env.VITE_IND_DB_TABLE || 'visits';

/** Visits whose images download at the same time during a full sync. */
const VISIT_IMAGE_DOWNLOAD_CONCURRENCY = 3;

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

// type DB = IDBPDatabase;

// let dbPromise: Promise<DB> | null = null;

// export async function getDB(): Promise<DB> {
//   if (!dbPromise) {
//     dbPromise = openDB(VITE_IND_DB_NAME, 2, {
//       upgrade(db) {
//         // Create visits table if it doesn't exist
//         if (!db.objectStoreNames.contains(VITE_IND_DB_TABLE)) {
//           const store = db.createObjectStore(VITE_IND_DB_TABLE, {
//             keyPath: 'id',
//             autoIncrement: true
//           });
//           store.createIndex('synced', 'synced', { unique: false });
//         }

//         // Create meta table if it doesn't exist (independent of visits table)
//         if (!db.objectStoreNames.contains('meta')) {
//           db.createObjectStore('meta', { keyPath: 'key' });
//         }
//       }
//     });
//   }
//   return dbPromise;
// }
// let dbPromise: Promise<EncryptedIndexedDB> | null = null;
// export async function getDB(): Promise<EncryptedIndexedDB> {
//   if (!dbPromise) {
//     dbPromise = (async () => {
//       const db = EncryptedIndexedDB.getInstance();
//       console.log({ dbPromise }, '2');

//       // await db.open();
//       return db;
//     })();
//   }
//   return dbPromise;
// }

export async function saveFormOffline(
  data: NewShiftSchemaType
): Promise<number | null> {
  try {
    const db = secureDB;
    // Minted here rather than at each creation site so no path can miss it: a
    // shift without one is re-created as a duplicate on every upload retry.
    // Any existing value is preserved, which is what makes the retry a no-op.
    const id = await db.add(VITE_IND_DB_TABLE, {
      ...data,
      clientVisitId: data.clientVisitId ?? crypto.randomUUID()
    });
    return id as number;
  } catch (error) {
    console.error('Error saving form to IndexedDB:', error);
    return null;
  }
}

/** Merges `data` over the stored record, so callers may pass only changed fields. */
export async function updateFormOffline(
  data: Partial<NewShiftSchemaType>
): Promise<boolean> {
  try {
    const db = secureDB;

    //we need id as number if it is tempId because numeric string will create different item.
    const id =
      data?.id && isNumericString(data.id.toString())
        ? Number(data.id)
        : data.id;
    if (!id) {
      console.error('Error updating form: ID is missing');
      return false;
    }
    // Fetch existing record first to avoid overwriting missing fields
    const existingData = await db.get<NewShiftSchemaType>(
      VITE_IND_DB_TABLE,
      id
    );
    const mergedData = {
      ...(existingData || {}),
      ...data
    };
    // null means "the caregiver resubmitted, so retry this shift".
    if (data.syncRejection === null) {
      delete mergedData.syncRejection;
    }
    await db.put(VITE_IND_DB_TABLE, mergedData, id);
    return true;
  } catch (error) {
    console.error('Error updating form in IndexedDB:', error);
    return false;
  }
}

export async function getUnsyncedForms(): Promise<NewShiftSchemaType[]> {
  try {
    // const db = await getDB();
    const db = secureDB;
    const forms = await db.getAll<NewShiftSchemaType>(VITE_IND_DB_TABLE);
    const filterForms = forms.filter(
      (item: NewShiftSchemaType) => item.synced === 0
    );
    return filterForms;
  } catch (error) {
    console.error('Error retrieving unsynced forms:', error);
    return [];
  }
}

export async function markFormSynced(id: number) {
  try {
    // const db = await getDB();
    const db = secureDB;
    const item = await db.get<NewShiftSchemaType>(VITE_IND_DB_TABLE, id);
    if (!item) {
      return;
    }
    item.synced = 1;
    await db.put(VITE_IND_DB_TABLE, item);
  } catch (error) {
    console.error(`Error marking form ${id} as synced:`, error);
  }
}

export async function updateId(id: number, newId: string) {
  try {
    const db = secureDB;
    const item = await db.get<NewShiftSchemaType>(VITE_IND_DB_TABLE, id);
    if (!item) {
      console.warn(`Form ${id} not found in IndexedDB`);
      return;
    }
    item.id = newId;
    await db.put(VITE_IND_DB_TABLE, item);
  } catch (error) {
    console.error(`Error updating form ${id}:`, error);
  }
}

export async function deleteItem(id: number | string): Promise<boolean> {
  try {
    const key = typeof id === 'string' && isNumericString(id) ? Number(id) : id;
    await secureDB.delete(VITE_IND_DB_TABLE, key);
    return true;
  } catch (error) {
    console.error(`Error deleting form ${id}:`, error);
    return false;
  }
}

export async function getAllForms(): Promise<NewShiftSchemaType[]> {
  try {
    // const db = await getDB();
    const forms = await secureDB.getAll<NewShiftSchemaType>(VITE_IND_DB_TABLE);
    return forms;
  } catch (error) {
    console.error('Error retrieving all forms:', error);
    return [];
  }
}

export async function getFormById(
  id: string | number
): Promise<NewShiftSchemaType | null> {
  try {
    const db = secureDB;
    const item = await db.get<NewShiftSchemaType>(VITE_IND_DB_TABLE, id);
    if (!item) {
      return null;
    }
    return item;
  } catch (error) {
    console.error('Error retriving form By Id:', error);
    return null;
  }
}

// Metadata :===================

const OWNER_USER_META_KEY = 'ownerUserId';

/**
 * IndexedDB is shared by every login on this origin (browser tabs + installed
 * PWA), and forced sign-outs keep it for offline recovery. Must run before the
 * signed-in user's screens read it, or they show — and sync uploads — the
 * previous user's visits.
 */
export async function claimOfflineStoreForUser(userId: string): Promise<void> {
  try {
    const owner = await secureDB.getMeta<string>(OWNER_USER_META_KEY);
    if (owner === userId) return;

    if (owner) {
      const unsynced = await getUnsyncedForms();
      if (unsynced.length > 0) {
        console.warn(
          `[OfflineStore] Discarding ${unsynced.length} unsynced visit(s) left by another user`
        );
      }
      await secureDB.clearUserDataStores();
    } else {
      // Unstamped store (pre-owner data): only synced rows are safe to drop.
      const unsynced = await getUnsyncedForms();
      if (unsynced.length === 0) {
        await secureDB.clearUserDataStores();
      }
    }

    await secureDB.setMeta(OWNER_USER_META_KEY, userId);
  } catch (error) {
    console.error('[OfflineStore] Failed to claim store for user', error);
  }
}

export async function getMeta(key: string) {
  await secureDB.getMeta(key);
}

export async function setMeta(key: string, value: string) {
  await secureDB.setMeta(key, value);
}

// export async function putItems(items: NewShiftSchemaType[]) {
//   const db = await getDB();

//   try {
//     const tx = db.transaction(VITE_IND_DB_TABLE, 'readwrite');
//     const store = tx.objectStore(VITE_IND_DB_TABLE);

//     for (const serverItem of items) {
//       // Only try to get existing item if serverItem has an id
//       if (serverItem.id !== undefined && serverItem.id !== null) {
//         const existingItem = await store.get(serverItem.id);

//         if (existingItem) {
//           // Merge: server data takes precedence, but preserve local 'synced' field
//           const mergedItem = {
//             ...existingItem,
//             startedAt: serverItem.startedAt,
//             endedAt: serverItem.endedAt,
//             clientId: serverItem.patient?.name,
//             notes: serverItem.notes,
//             synced: existingItem.synced ?? 1 // Preserve local synced status, default to 1 if from server
//           };

//           await store.put(mergedItem);
//         } else {
//           // New item from server - add it with synced = 1 (already synced)
//           const newItem = {
//             id: serverItem.id,
//             startedAt: serverItem.startedAt,
//             endedAt: serverItem.endedAt,
//             clientId: serverItem.patient?.name,
//             notes: serverItem.notes,
//             address: serverItem.address,
//             orgName: serverItem.orgName,
//             serviceType: serverItem.serviceType,
//             synced: 1 // Items from server are already synced
//           };

//           await store.put(newItem);
//         }
//       } else {
//         // Item doesn't have an id, add it as new (IndexedDB will auto-generate id)
//         const newItem = {
//           ...serverItem,
//           synced: 1
//         };
//         await store.add(newItem);
//       }
//     }

//     await tx.done;
//   } catch (error) {
//     console.error('Error in putItems:', error);
//     throw error;
//   }
// }
export async function putItems(items: NewShiftSchemaType[]) {
  const existingRows =
    await secureDB.getAll<NewShiftSchemaType>(VITE_IND_DB_TABLE);
  const existingById = new Map(
    existingRows
      .filter((row) => row.id != null)
      .map((row) => [String(row.id), row])
  );

  // Bounded: on a fresh device every visit's images used to download at once,
  // queuing the dashboard's own requests (shift status, announcements) behind
  // them in the browser's connection pool (#1045).
  const ShiftData = await mapWithConcurrency(
    items ?? [],
    VISIT_IMAGE_DOWNLOAD_CONCURRENCY,
    async (item) => {
      const { patient, filePaths, ...rest } = item;
      const files = await downloadVisitImages(
        filePaths?.filter((f) => f !== undefined) || []
      );
      const normalized = normalizeVisitForLocal({
        ...rest,
        clientName: `${patient?.firstName || ''} ${patient?.lastName || ''}`,
        clientId: patient?.id,
        image: files,
        filePaths,
        synced: 1
      });
      const prev =
        item.id != null ? existingById.get(String(item.id)) : undefined;
      if (!prev) return normalized;

      // Preserve local docs/geo when the list payload omitted those columns.
      return normalizeVisitForLocal({
        ...prev,
        ...normalized,
        notes: normalized.notes ?? prev.notes,
        shiftLogs: normalized.shiftLogs ?? prev.shiftLogs,
        signature: normalized.signature ?? prev.signature,
        latitude: normalized.latitude ?? prev.latitude,
        longitude: normalized.longitude ?? prev.longitude,
        gpsAccuracy: normalized.gpsAccuracy ?? prev.gpsAccuracy,
        image:
          normalized.image != null &&
          !(Array.isArray(normalized.image) && normalized.image.length === 0)
            ? normalized.image
            : prev.image
      } as StoredShift);
    }
  );
  await secureDB.clearStore(VITE_IND_DB_TABLE);
  await secureDB.bulkAdd<NewShiftSchemaType>(VITE_IND_DB_TABLE, ShiftData);
}

export async function deleteMany(ids: string[]) {
  await secureDB.deleteMany(VITE_IND_DB_TABLE, ids);
}

export async function getAllNotifications() {
  return await secureDB.getAll<NotificationIDBSchema>('notifications');
}

export async function getChangedNotifications() {
  const notifications =
    await secureDB.getAll<NotificationIDBSchema>('notifications');
  return notifications.filter((notification) => notification.isChanged === 1);
}

export async function markNotificationsAsRead(ids: string[]) {
  const notifications =
    await secureDB.getAll<NotificationIDBSchema>('notifications');
  const updatedNotifications = notifications.map((notification) => {
    if (ids.includes(notification.id)) {
      return { ...notification, status: 'READ', isChanged: 1 };
    }
    return notification;
  });

  await secureDB.clearStore('notifications');
  await secureDB.bulkAdd('notifications', updatedNotifications);
}

export async function markAllNotificationsAsRead() {
  const notifications =
    await secureDB.getAll<NotificationIDBSchema>('notifications');
  const updatedNotifications = notifications.map((notification) => {
    if (notification.status === 'UNREAD') {
      return { ...notification, status: 'READ', isChanged: 1 };
    }
    return notification;
  });

  await secureDB.clearStore('notifications');
  await secureDB.bulkAdd('notifications', updatedNotifications);
}

export async function resetNotifications(
  notifications: NotificationIDBSchema[]
) {
  await secureDB.clearStore('notifications');
  await secureDB.bulkAdd('notifications', notifications);
}

export async function mergeNotifications(
  notifications: NotificationIDBSchema[]
) {
  if (notifications.length === 0) {
    return;
  }

  const existing =
    await secureDB.getAll<NotificationIDBSchema>('notifications');
  const byId = new Map(existing.map((item) => [item.id, item]));

  for (const notification of notifications) {
    byId.set(notification.id, {
      ...(byId.get(notification.id) ?? {}),
      ...notification,
      isChanged: 0
    });
  }

  const merged = Array.from(byId.values()).sort(
    (a, b) =>
      new Date(b.createdAt || 0).getTime() -
      new Date(a.createdAt || 0).getTime()
  );

  await secureDB.clearStore('notifications');
  await secureDB.bulkAdd('notifications', merged);
}

export async function addNotification(notification: NotificationDTO) {
  const item: NotificationIDBSchema = {
    ...notification,
    isChanged: 0
  };
  await secureDB.put('notifications', item);
}

export async function setSystemSetting(key: string, value: string) {
  const payload = {
    key,
    value
  };
  await secureDB.add('systemSettings', payload);
}

export async function setMultipleSystemSetting(
  data: { key: string; value: string | number | Date | null }[]
) {
  await secureDB.bulkAddKeyValueData('systemSettings', data);
}

export async function getSystemSetting(key: string) {
  return await secureDB.get('systemSettings', key);
}
