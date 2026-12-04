import { shiftMedicalProfessionalVisitRepository } from '@api/repositories/shiftMedicalProfessionalVisit';

import { isValidVisitUuid } from '@/helper';

import {
  getUnsyncedShiftMedicalProfessionalVisits,
  markShiftMedicalProfessionalVisitSynced
} from './shiftMedicalProfessionalVisit';

export async function syncPendingShiftMedicalProfessionalVisitData(): Promise<boolean> {
  const rows = (await getUnsyncedShiftMedicalProfessionalVisits()).filter(
    (row) => isValidVisitUuid(row.visitId)
  );
  if (!rows.length) return true;

  try {
    const res = await shiftMedicalProfessionalVisitRepository.bulkUpsert({
      items: rows.map((row) => ({
        id: row.id,
        visitId: row.visitId,
        professionalType: row.professionalType,
        ...(row.otherProfessionalType
          ? { otherProfessionalType: row.otherProfessionalType }
          : {}),
        visitedAt: row.visitedAt,
        reason: row.reason,
        clientUpdatedAt: row.clientUpdatedAt
      }))
    });
    if (res.data?.success === false) {
      throw new Error('Medical visit bulk upsert failed');
    }
    for (const row of rows) {
      await markShiftMedicalProfessionalVisitSynced(row.id);
    }
    return true;
  } catch {
    return false;
  }
}
