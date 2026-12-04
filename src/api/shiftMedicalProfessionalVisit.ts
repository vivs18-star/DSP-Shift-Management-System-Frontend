import { shiftMedicalProfessionalVisitQueryKeyMap } from './common/shiftMedicalProfessionalVisit.queryKey';
import { shiftMedicalProfessionalVisitRepository } from './repositories/shiftMedicalProfessionalVisit';

import { useMutation, useQuery } from '.';

import type {
  BulkUpsertShiftMedicalProfessionalVisitPayload,
  CreateShiftMedicalProfessionalVisitPayload,
  ShiftMedicalProfessionalVisitDTO
} from './types/shiftMedicalProfessionalVisit.dto';

export function useShiftMedicalProfessionalVisits(
  shiftId: string | undefined,
  enabled = true
) {
  return useQuery({
    queryKey: shiftMedicalProfessionalVisitQueryKeyMap.listForShift(
      shiftId ?? ''
    ),
    enabled: Boolean(shiftId) && enabled && navigator.onLine,
    queryFn: async () => {
      const res = await shiftMedicalProfessionalVisitRepository.listForShift(
        shiftId!
      );
      return {
        data: (res.data?.data ?? []) as ShiftMedicalProfessionalVisitDTO[]
      };
    }
  });
}

export function useBulkUpsertShiftMedicalProfessionalVisits() {
  return useMutation({
    mutationFn: async (
      payload: BulkUpsertShiftMedicalProfessionalVisitPayload
    ) => {
      const res =
        await shiftMedicalProfessionalVisitRepository.bulkUpsert(payload);
      return res.data?.data ?? [];
    },
    showToast: false
  });
}

export function useCreateShiftMedicalProfessionalVisit() {
  return useMutation({
    mutationFn: async (payload: CreateShiftMedicalProfessionalVisitPayload) => {
      const res = await shiftMedicalProfessionalVisitRepository.create(payload);
      return res.data?.data;
    },
    showToast: false
  });
}
