import { secureDB } from '@/db/secureDataBase';

import type { ShiftMedicalProfessionalVisitDTO } from '@api/types/shiftMedicalProfessionalVisit.dto';

const MEDICAL_VISIT_STORE = 'shiftMedicalProfessionalVisits';

export type LocalShiftMedicalProfessionalVisit =
  ShiftMedicalProfessionalVisitDTO & {
    synced: 0 | 1;
  };

export async function saveShiftMedicalProfessionalVisitLocal(
  row: LocalShiftMedicalProfessionalVisit
): Promise<void> {
  await secureDB.put(MEDICAL_VISIT_STORE, row, row.id);
}

export async function getMedicalVisitsByShiftId(
  shiftId: string
): Promise<LocalShiftMedicalProfessionalVisit[]> {
  const all =
    await secureDB.getAll<LocalShiftMedicalProfessionalVisit>(
      MEDICAL_VISIT_STORE
    );
  return all
    .filter((row) => row.visitId === shiftId)
    .sort(
      (a, b) =>
        new Date(b.visitedAt).getTime() - new Date(a.visitedAt).getTime()
    );
}

export async function getUnsyncedShiftMedicalProfessionalVisits(): Promise<
  LocalShiftMedicalProfessionalVisit[]
> {
  const all =
    await secureDB.getAll<LocalShiftMedicalProfessionalVisit>(
      MEDICAL_VISIT_STORE
    );
  return all.filter((row) => row.synced === 0);
}

export async function markShiftMedicalProfessionalVisitSynced(
  id: string
): Promise<void> {
  const row = await secureDB.get<LocalShiftMedicalProfessionalVisit>(
    MEDICAL_VISIT_STORE,
    id
  );
  if (!row) return;
  await secureDB.put(MEDICAL_VISIT_STORE, { ...row, synced: 1 }, id);
}

/** After offline visit sync, re-key medical visit rows from local visit id to server UUID. */
export async function remapShiftMedicalProfessionalVisitShiftId(
  oldShiftId: string,
  newShiftId: string
): Promise<void> {
  if (!oldShiftId || !newShiftId || oldShiftId === newShiftId) return;

  const rows =
    await secureDB.getAll<LocalShiftMedicalProfessionalVisit>(
      MEDICAL_VISIT_STORE
    );
  for (const row of rows) {
    if (row.visitId !== oldShiftId) continue;
    await secureDB.put(
      MEDICAL_VISIT_STORE,
      { ...row, visitId: newShiftId, synced: 0 },
      row.id
    );
  }
}

export { MEDICAL_VISIT_STORE };
