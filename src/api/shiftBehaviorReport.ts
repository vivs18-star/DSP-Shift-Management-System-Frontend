import { useQueryClient, type UseQueryResult } from '@tanstack/react-query';

import { shiftBehaviorReportQueryKeyMap } from './common/shiftBehaviorReport.queryKey';
import { shiftBehaviorReportRepository } from './repositories/shiftBehaviorReport';
import {
  CreateShiftBehaviorReportPayload,
  ShiftBehaviorReportDTO
} from './types/shiftBehaviorReport.dto';

import { useMutation, useQuery } from '.';

/** DSP: report new client behavior during a shift. Creates an admin alert. */
export const useCreateShiftBehaviorReport = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['shift-behavior-reports', 'create'],
    mutationFn: async (payload: CreateShiftBehaviorReportPayload) => {
      const response = await shiftBehaviorReportRepository.create(payload);
      return response.data;
    },
    showToast: false,
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: shiftBehaviorReportQueryKeyMap.listForShift(variables.visitId)
      });
    }
  });
};

/** Behavior reports already submitted for this shift. */
export const useShiftBehaviorReports = (
  shiftId: string,
  enabled = true
): UseQueryResult<ShiftBehaviorReportDTO[]> => {
  return useQuery({
    queryKey: shiftBehaviorReportQueryKeyMap.listForShift(shiftId),
    queryFn: async () => {
      const response =
        await shiftBehaviorReportRepository.listForShift(shiftId);
      return { data: (response.data?.data ?? []) as ShiftBehaviorReportDTO[] };
    },
    enabled: Boolean(shiftId) && enabled
  });
};
