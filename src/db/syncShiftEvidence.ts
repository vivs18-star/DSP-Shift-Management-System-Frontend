import { shiftEvidenceRepository } from '@api/repositories/shiftEvidence';
import { isValidVisitUuid } from '@/helper';

import {
  getUnsyncedShiftEvidence,
  markShiftEvidenceSynced
} from './shiftEvidence';

export async function syncPendingShiftEvidenceData(): Promise<boolean> {
  const rows = (await getUnsyncedShiftEvidence()).filter((row) =>
    isValidVisitUuid(row.shiftId)
  );
  if (!rows.length) return true;

  try {
    const res = await shiftEvidenceRepository.bulkUpsert({
      items: rows.map((row) => ({
        id: row.id,
        shiftId: row.shiftId,
        type: row.type,
        ...(row.content ? { content: row.content } : {}),
        ...(row.transcriptText ? { transcriptText: row.transcriptText } : {}),
        ...(row.fileId ? { fileId: row.fileId } : {}),
        ...(row.linkedItemId ? { linkedItemId: row.linkedItemId } : {})
      }))
    });
    if (res.data?.success === false) {
      throw new Error('Evidence bulk upsert failed');
    }
    for (const row of rows) {
      await markShiftEvidenceSynced(row.id);
    }
    return true;
  } catch (e) {
    console.error('[syncShiftEvidence]', e);
    return false;
  }
}
