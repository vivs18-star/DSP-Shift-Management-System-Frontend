import { useCallback, useEffect, useState } from 'react';

import { filesRepository } from '@api/repositories/files';
import {
  useBulkUpsertShiftEvidence,
  useShiftEvidenceList
} from '@api/shiftEvidence';

import {
  getEvidenceByShiftId,
  saveShiftEvidenceLocal,
  type LocalShiftEvidence
} from '@/db/shiftEvidence';
import { isValidVisitUuid } from '@/helper';

import type { ShiftEvidenceType } from '@api/types/shiftEvidence.dto';

async function uploadShiftFile(
  clientId: string,
  file: File,
  documentType: string
): Promise<string | null> {
  const formData = new FormData();
  formData.append('relatedEntityType', 'PATIENT');
  formData.append('relatedEntityId', clientId);
  formData.append('documentType', documentType);
  formData.append('files', file);
  const uploadResponse = await filesRepository.upload(formData);
  const fileIds = (uploadResponse as { data?: { fileIds?: string[] } })?.data
    ?.fileIds;
  return fileIds?.[0] ?? null;
}

export function useShiftEvidence(params: {
  shiftId: string | undefined;
  clientId: string | undefined;
  userId: string | undefined;
  authorName: string;
  disabled?: boolean;
}) {
  const [entries, setEntries] = useState<LocalShiftEvidence[]>([]);
  const canSyncToServer = Boolean(
    params.shiftId && isValidVisitUuid(params.shiftId)
  );
  const { data: serverRows } = useShiftEvidenceList(
    params.shiftId,
    canSyncToServer
  );
  const { mutateAsync: bulkUpsert } = useBulkUpsertShiftEvidence();

  const reloadLocal = useCallback(async (shiftId: string) => {
    const local = await getEvidenceByShiftId(shiftId);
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
      const local = await getEvidenceByShiftId(params.shiftId!);
      const localIds = new Set(local.map((e) => e.id));
      for (const row of rows) {
        if (!localIds.has(row.id)) {
          await saveShiftEvidenceLocal({
            ...row,
            synced: 1,
            authorName: params.authorName
          });
        }
      }
      await reloadLocal(params.shiftId!);
    })();
  }, [serverRows, params.shiftId, params.authorName, reloadLocal]);

  const appendEvidence = useCallback(
    async (patch: {
      type: ShiftEvidenceType;
      content?: string;
      transcriptText?: string;
      fileId?: string;
      linkedItemId?: string;
    }) => {
      if (!params.shiftId || !params.userId || params.disabled) return null;

      const row: LocalShiftEvidence = {
        id: crypto.randomUUID(),
        shiftId: params.shiftId,
        type: patch.type,
        content: patch.content ?? null,
        transcriptText: patch.transcriptText ?? null,
        fileId: patch.fileId ?? null,
        linkedItemId: patch.linkedItemId ?? null,
        createdByUserId: params.userId,
        createdAt: new Date().toISOString(),
        synced: 0,
        authorName: params.authorName
      };

      await saveShiftEvidenceLocal(row);
      setEntries((prev) => [row, ...prev]);

      if (navigator.onLine && canSyncToServer) {
        try {
          await bulkUpsert({
            items: [
              {
                id: row.id,
                shiftId: row.shiftId,
                type: row.type,
                ...(row.content ? { content: row.content } : {}),
                ...(row.transcriptText
                  ? { transcriptText: row.transcriptText }
                  : {}),
                ...(row.fileId ? { fileId: row.fileId } : {}),
                ...(row.linkedItemId ? { linkedItemId: row.linkedItemId } : {})
              }
            ]
          });
          await saveShiftEvidenceLocal({ ...row, synced: 1 });
          setEntries((prev) =>
            prev.map((e) => (e.id === row.id ? { ...e, synced: 1 } : e))
          );
        } catch {
          /* offline sync will retry */
        }
      }

      return row;
    },
    [params, bulkUpsert, canSyncToServer]
  );

  const addNotepadEntry = useCallback(
    async (content: string) => {
      const trimmed = content.trim();
      if (!trimmed) return;
      await appendEvidence({ type: 'NOTEPAD', content: trimmed });
    },
    [appendEvidence]
  );

  const updateNotepadEntry = useCallback(
    async (id: string, content: string) => {
      const trimmed = content.trim();
      if (!trimmed || !params.shiftId || !params.userId || params.disabled)
        return;

      const existing = entries.find((entry) => entry.id === id);
      if (!existing || existing.type !== 'NOTEPAD') return;

      const updatedRow: LocalShiftEvidence = {
        ...existing,
        content: trimmed,
        synced: 0
      };

      await saveShiftEvidenceLocal(updatedRow);
      setEntries((prev) =>
        prev.map((entry) => (entry.id === id ? updatedRow : entry))
      );

      if (navigator.onLine && canSyncToServer) {
        try {
          await bulkUpsert({
            items: [
              {
                id: updatedRow.id,
                shiftId: updatedRow.shiftId,
                type: updatedRow.type,
                ...(updatedRow.content ? { content: updatedRow.content } : {}),
                ...(updatedRow.transcriptText
                  ? { transcriptText: updatedRow.transcriptText }
                  : {}),
                ...(updatedRow.fileId ? { fileId: updatedRow.fileId } : {}),
                ...(updatedRow.linkedItemId
                  ? { linkedItemId: updatedRow.linkedItemId }
                  : {})
              }
            ]
          });
          await saveShiftEvidenceLocal({ ...updatedRow, synced: 1 });
          setEntries((prev) =>
            prev.map((entry) =>
              entry.id === id ? { ...updatedRow, synced: 1 } : entry
            )
          );
        } catch {
          /* offline sync will retry */
        }
      }
    },
    [
      bulkUpsert,
      canSyncToServer,
      entries,
      params.disabled,
      params.shiftId,
      params.userId
    ]
  );

  const addNote = useCallback(
    async (content: string, linkedItemId?: string) => {
      const trimmed = content.trim();
      if (!trimmed) return;
      await appendEvidence({
        type: 'NOTE',
        content: trimmed,
        ...(linkedItemId ? { linkedItemId } : {})
      });
    },
    [appendEvidence]
  );

  const addImageEvidence = useCallback(
    async (file: File) => {
      if (!params.clientId) return;
      const fileId = await uploadShiftFile(
        params.clientId,
        file,
        'SHIFT_EVIDENCE_IMAGE'
      );
      if (!fileId) return;
      await appendEvidence({ type: 'IMAGE', fileId });
    },
    [appendEvidence, params.clientId]
  );

  const addVoiceEvidence = useCallback(
    async (file: File) => {
      if (!params.clientId) return;
      const fileId = await uploadShiftFile(
        params.clientId,
        file,
        'SHIFT_EVIDENCE_VOICE'
      );
      if (!fileId) return;
      await appendEvidence({ type: 'VOICE', fileId });
    },
    [appendEvidence, params.clientId]
  );

  const notepadEntries = entries.filter((e) => e.type === 'NOTEPAD');

  return {
    entries,
    notepadEntries,
    addNotepadEntry,
    updateNotepadEntry,
    addNote,
    addImageEvidence,
    addVoiceEvidence
  };
}
