import { shiftEvidenceRepository } from '@api/repositories/shiftEvidence';
import { useMutation, useQuery } from '@tanstack/react-query';

import type {
  BulkUpsertShiftEvidencePayload,
  CreateShiftEvidencePayload
} from '@api/types/shiftEvidence.dto';

export const shiftEvidenceQueryKeys = {
  byShift: (shiftId: string) => ['shift-evidence', shiftId] as const
};

export function useShiftEvidenceList(
  shiftId: string | undefined,
  enabled = true
) {
  return useQuery({
    queryKey: shiftEvidenceQueryKeys.byShift(shiftId ?? ''),
    enabled: Boolean(shiftId) && enabled && navigator.onLine,
    queryFn: async () => {
      const res = await shiftEvidenceRepository.listForShift(shiftId!);
      return res.data?.data ?? [];
    }
  });
}

export function useCreateShiftEvidence() {
  return useMutation({
    mutationFn: async (payload: CreateShiftEvidencePayload) => {
      const res = await shiftEvidenceRepository.create(payload);
      return res.data?.data;
    }
  });
}

export function useBulkUpsertShiftEvidence() {
  return useMutation({
    mutationFn: async (payload: BulkUpsertShiftEvidencePayload) => {
      const res = await shiftEvidenceRepository.bulkUpsert(payload);
      return res.data?.data ?? [];
    }
  });
}
