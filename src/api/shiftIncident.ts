import { useQueryClient, type UseQueryResult } from '@tanstack/react-query';

import { shiftIncidentQueryKeyMap } from './common/shiftIncident.queryKey';
import { shiftIncidentRepository } from './repositories/shiftIncident';
import {
  CreateShiftIncidentPayload,
  ShiftIncidentDTO
} from './types/shiftIncident.dto';

import { useMutation, useQuery } from '.';

/** DSP: report an incident during a shift. Uncapped — every submission creates a new admin alert. */
export const useCreateShiftIncident = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['shift-incidents', 'create'],
    mutationFn: async (payload: CreateShiftIncidentPayload) => {
      const response = await shiftIncidentRepository.create(payload);
      return response.data;
    },
    showToast: false,
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: shiftIncidentQueryKeyMap.listForShift(variables.visitId)
      });
    }
  });
};

/** Incidents already reported for this shift (e.g. to reflect count in UI). */
export const useShiftIncidents = (
  shiftId: string,
  enabled = true
): UseQueryResult<ShiftIncidentDTO[]> => {
  return useQuery({
    queryKey: shiftIncidentQueryKeyMap.listForShift(shiftId),
    queryFn: async () => {
      const response = await shiftIncidentRepository.listForShift(shiftId);
      // The useQuery wrapper unwraps `.data`, so hand it the envelope.
      return { data: (response.data?.data ?? []) as ShiftIncidentDTO[] };
    },
    enabled: Boolean(shiftId) && enabled
  });
};
