import { shiftCarePlanRepository } from '@api/repositories/shiftCarePlan';
import { SHIFT_SNAPSHOT_HISTORY_DAYS } from '@features/Caregiver/NewShift/snapshotBuilder';
import { useMutation, useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';

import {
  getItemsByVisitId,
  getSnapshotByVisitId,
  saveShiftCarePlanItemsLocal,
  saveSnapshotLocal,
  type LocalShiftCarePlanItem,
  type LocalShiftCarePlanSnapshot
} from '@/db/shiftCarePlan';

import type {
  AiNoteReviewResult,
  BulkUpsertSnapshotPayload,
  ShiftAutofillCandidateResponse,
  ShiftNoteGenerateMode,
  UpdateShiftCarePlanItemPayload,
  VisitSnapshotResponse
} from '@api/types/shiftCarePlan.dto';

function localSnapshotNeedsUpload(
  snapshot: LocalShiftCarePlanSnapshot | null,
  items: LocalShiftCarePlanItem[]
): boolean {
  if (!snapshot || !items.length) return false;
  if (snapshot.synced === 0) return true;
  return items.some((item) => item.synced === 0);
}

async function cacheServerSnapshot(data: VisitSnapshotResponse): Promise<void> {
  await saveSnapshotLocal({ ...data.snapshot, synced: 1 });
  await saveShiftCarePlanItemsLocal(
    data.items.map((item) => ({ ...item, synced: 1 as const }))
  );
}

export const shiftCarePlanQueryKeys = {
  snapshot: (visitId: string) => ['shift-care-plan-snapshot', visitId] as const,
  priorItems: (clientId: string) =>
    ['shift-care-plan-prior', clientId] as const,
  itemAuditLogs: (itemId: string) =>
    ['shift-care-plan-item-audit', itemId] as const,
  autofillCandidate: (visitId: string) =>
    ['shift-care-plan-autofill', visitId] as const
};

export function useVisitCarePlanSnapshot(
  visitId: string | undefined,
  enabled = true
) {
  return useQuery({
    queryKey: shiftCarePlanQueryKeys.snapshot(visitId ?? ''),
    enabled: Boolean(visitId) && enabled,
    queryFn: async () => {
      const localSnapshot = await getSnapshotByVisitId(visitId!);
      const localItems = await getItemsByVisitId(visitId!);
      const hasLocal = Boolean(localSnapshot && localItems.length > 0);
      const preferLocal =
        !navigator.onLine ||
        localSnapshotNeedsUpload(localSnapshot, localItems);

      if (preferLocal && hasLocal) {
        return {
          snapshot: localSnapshot!,
          items: localItems
        };
      }

      if (navigator.onLine) {
        try {
          const res = await shiftCarePlanRepository.getSnapshotForVisit(
            visitId!
          );
          const serverData = res.data?.data as
            | VisitSnapshotResponse
            | undefined;
          if (serverData?.snapshot && serverData.items?.length) {
            await cacheServerSnapshot(serverData);
            return serverData;
          }
        } catch (error) {
          if (!isAxiosError(error) || error.response?.status !== 404) {
            if (hasLocal) {
              return {
                snapshot: localSnapshot!,
                items: localItems
              };
            }
            throw error;
          }
        }
      }

      if (hasLocal) {
        return {
          snapshot: localSnapshot!,
          items: localItems
        };
      }

      return null;
    },
    retry: (failureCount, error) => {
      if (isAxiosError(error) && error.response?.status === 404) {
        return false;
      }
      return failureCount < 1;
    }
  });
}

export function usePriorCarePlanItems(
  clientId: string | undefined,
  enabled = true
) {
  const sinceIso = new Date(
    Date.now() - SHIFT_SNAPSHOT_HISTORY_DAYS * 24 * 60 * 60 * 1000
  ).toISOString();

  return useQuery({
    queryKey: shiftCarePlanQueryKeys.priorItems(clientId ?? ''),
    enabled: Boolean(clientId) && enabled,
    queryFn: async () => {
      const res = await shiftCarePlanRepository.listPriorItems({
        clientId: clientId!,
        sinceIso
      });
      return res.data?.data ?? [];
    },
    staleTime: 5 * 60 * 1000
  });
}

export function useBulkUpsertShiftCarePlanSnapshot() {
  return useMutation({
    mutationFn: async (payload: BulkUpsertSnapshotPayload) => {
      const res = await shiftCarePlanRepository.bulkUpsertSnapshot(payload);
      return res.data?.data;
    }
  });
}

export function useUpdateShiftCarePlanItem() {
  return useMutation({
    mutationFn: async ({
      itemId,
      payload
    }: {
      itemId: string;
      payload: UpdateShiftCarePlanItemPayload;
    }) => {
      const res = await shiftCarePlanRepository.updateItem(itemId, payload);
      return res.data?.data;
    }
  });
}

export function useShiftCarePlanItemAuditLogs(
  itemId: string | undefined,
  enabled = false
) {
  return useQuery({
    queryKey: shiftCarePlanQueryKeys.itemAuditLogs(itemId ?? ''),
    enabled: Boolean(itemId) && enabled,
    queryFn: async () => {
      const res = await shiftCarePlanRepository.listItemAuditLogs(itemId!);
      return res.data?.data ?? [];
    }
  });
}

export function useAlignCarePlanItem() {
  return useMutation({
    mutationFn: async (params: {
      visitId: string;
      carePlanId: string;
      status?: string;
      comment?: string;
    }) => {
      const res = await shiftCarePlanRepository.alignCarePlanItem(params);
      return res.data?.data;
    }
    // Errors/success toasts are owned by useShiftCarePlanAiAssist (raw RQ mutation).
  });
}

export function useGenerateShiftNote() {
  return useMutation({
    mutationFn: async (params: {
      visitId: string;
      mode: ShiftNoteGenerateMode;
      existingNotes?: string;
    }) => {
      const res = await shiftCarePlanRepository.generateShiftNote(params);
      return res.data?.data;
    }
  });
}

/** AI grammar & clarity review of the shift note. Read-only: never saves. */
export function useAiNoteReview() {
  return useMutation({
    mutationFn: async (params: {
      visitId: string;
      notes: string;
    }): Promise<AiNoteReviewResult | null> => {
      const res = await shiftCarePlanRepository.reviewShiftNote(params);
      return res.data?.data ?? null;
    }
  });
}

export async function fetchShiftAutofillCandidate(
  visitId: string,
  options?: { rephraseNotes?: boolean }
): Promise<ShiftAutofillCandidateResponse | null> {
  const res = await shiftCarePlanRepository.getAutofillCandidate(
    visitId,
    options
  );
  return res.data?.data ?? null;
}

export function useShiftAutofillCandidate(
  visitId: string | undefined,
  enabled = false
) {
  return useQuery({
    queryKey: shiftCarePlanQueryKeys.autofillCandidate(visitId ?? ''),
    enabled: Boolean(visitId) && enabled,
    queryFn: async () => fetchShiftAutofillCandidate(visitId!),
    staleTime: Infinity,
    retry: false
  });
}
