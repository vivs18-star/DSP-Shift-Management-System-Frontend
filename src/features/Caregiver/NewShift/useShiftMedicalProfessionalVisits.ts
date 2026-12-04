import { useCallback, useEffect, useState } from 'react';

import {
  useBulkUpsertShiftMedicalProfessionalVisits,
  useShiftMedicalProfessionalVisits as useShiftMedicalProfessionalVisitsQuery
} from '@api/shiftMedicalProfessionalVisit';

import {
  getMedicalVisitsByShiftId,
  saveShiftMedicalProfessionalVisitLocal,
  type LocalShiftMedicalProfessionalVisit
} from '@/db/shiftMedicalProfessionalVisit';
import { isValidVisitUuid } from '@/helper';

import type {
  CreateShiftMedicalProfessionalVisitPayload,
  MedicalProfessionalType
} from '@api/types/shiftMedicalProfessionalVisit.dto';

export function useShiftMedicalProfessionalVisits(params: {
  shiftId: string | undefined;
  userId: string | undefined;
  disabled?: boolean;
}) {
  const [entries, setEntries] = useState<LocalShiftMedicalProfessionalVisit[]>(
    []
  );
  const canSyncToServer = Boolean(
    params.shiftId && isValidVisitUuid(params.shiftId)
  );
  const { data: serverRows } = useShiftMedicalProfessionalVisitsQuery(
    params.shiftId,
    canSyncToServer
  );
  const { mutateAsync: bulkUpsert } =
    useBulkUpsertShiftMedicalProfessionalVisits();

  const reloadLocal = useCallback(async (shiftId: string) => {
    const local = await getMedicalVisitsByShiftId(shiftId);
    setEntries(local);
  }, []);

  useEffect(() => {
    if (!params.shiftId) {
      setEntries([]);
      return;
    }
    void reloadLocal(params.shiftId);
  }, [params.shiftId, reloadLocal, serverRows]);

  useEffect(() => {
    const rows = Array.isArray(serverRows) ? serverRows : [];
    if (!params.shiftId || rows.length === 0) return;
    void (async () => {
      const local = await getMedicalVisitsByShiftId(params.shiftId!);
      const localIds = new Set(local.map((row) => row.id));
      for (const row of rows) {
        if (!localIds.has(row.id)) {
          await saveShiftMedicalProfessionalVisitLocal({
            ...row,
            synced: 1
          });
        }
      }
      await reloadLocal(params.shiftId!);
    })();
  }, [serverRows, params.shiftId, reloadLocal]);

  const addVisit = useCallback(
    async (input: {
      professionalType: MedicalProfessionalType;
      otherProfessionalType?: string;
      visitedAt: string;
      reason: string;
    }) => {
      if (!params.shiftId || !params.userId || params.disabled) return null;

      const nowIso = new Date().toISOString();
      const row: LocalShiftMedicalProfessionalVisit = {
        id: crypto.randomUUID(),
        visitId: params.shiftId,
        professionalType: input.professionalType,
        otherProfessionalType:
          input.professionalType === 'OTHER'
            ? (input.otherProfessionalType?.trim() ?? null)
            : null,
        visitedAt: input.visitedAt,
        reason: input.reason.trim(),
        createdByUserId: params.userId,
        clientUpdatedAt: nowIso,
        createdAt: nowIso,
        synced: 0
      };

      await saveShiftMedicalProfessionalVisitLocal(row);
      setEntries((prev) => [row, ...prev]);

      if (navigator.onLine && canSyncToServer) {
        try {
          const payload: CreateShiftMedicalProfessionalVisitPayload = {
            id: row.id,
            visitId: row.visitId,
            professionalType: row.professionalType,
            ...(row.otherProfessionalType
              ? { otherProfessionalType: row.otherProfessionalType }
              : {}),
            visitedAt: row.visitedAt,
            reason: row.reason,
            clientUpdatedAt: row.clientUpdatedAt
          };
          await bulkUpsert({ items: [payload] });
          await saveShiftMedicalProfessionalVisitLocal({ ...row, synced: 1 });
          setEntries((prev) =>
            prev.map((entry) =>
              entry.id === row.id ? { ...entry, synced: 1 } : entry
            )
          );
        } catch {
          /* offline sync will retry */
        }
      }

      return row;
    },
    [params, bulkUpsert, canSyncToServer]
  );

  return {
    entries,
    addVisit
  };
}
