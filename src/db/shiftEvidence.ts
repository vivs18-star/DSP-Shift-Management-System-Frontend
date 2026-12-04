import { secureDB } from '@/db/secureDataBase';

import type { ShiftEvidenceDTO } from '@api/types/shiftEvidence.dto';

const EVIDENCE_STORE = 'shiftEvidence';

export type LocalShiftEvidence = ShiftEvidenceDTO & {
  synced: 0 | 1;
  /** Cached for offline notepad display */
  authorName?: string;
};

export async function saveShiftEvidenceLocal(
  row: LocalShiftEvidence
): Promise<void> {
  await secureDB.put(EVIDENCE_STORE, row, row.id);
}

export async function getEvidenceByShiftId(
  shiftId: string
): Promise<LocalShiftEvidence[]> {
  const all = await secureDB.getAll<LocalShiftEvidence>(EVIDENCE_STORE);
  return all
    .filter((e) => e.shiftId === shiftId)
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
}

export async function getUnsyncedShiftEvidence(): Promise<
  LocalShiftEvidence[]
> {
  const all = await secureDB.getAll<LocalShiftEvidence>(EVIDENCE_STORE);
  return all.filter((e) => e.synced === 0);
}

export async function markShiftEvidenceSynced(id: string): Promise<void> {
  const row = await secureDB.get<LocalShiftEvidence>(EVIDENCE_STORE, id);
  if (!row) return;
  await secureDB.put(EVIDENCE_STORE, { ...row, synced: 1 }, id);
}

/** After offline visit sync, re-key evidence rows from local visit id to server UUID. */
export async function remapShiftEvidenceShiftId(
  oldShiftId: string,
  newShiftId: string
): Promise<void> {
  if (!oldShiftId || !newShiftId || oldShiftId === newShiftId) return;

  const rows = await secureDB.getAll<LocalShiftEvidence>(EVIDENCE_STORE);
  for (const row of rows) {
    if (row.shiftId !== oldShiftId) continue;
    await secureDB.put(
      EVIDENCE_STORE,
      { ...row, shiftId: newShiftId, synced: 0 },
      row.id
    );
  }
}

export { EVIDENCE_STORE };
