import { visitsQueryKeyMap } from '@api/common/visits.queryKey';
import { shiftFormRepository } from '@api/repositories/shiftForm';
import { useQueryClient } from '@tanstack/react-query';

import { useMutation, useQuery } from '.';

import type {
  CreateVisitFromShiftFormPayload,
  CreateVisitFromShiftFormResponse,
  ExtractShiftFormResponse,
  ShiftFormFilesPayload
} from '@api/types/shiftForm.dto';

export const shiftFormQueryKeys = {
  byDsp: (dspId: string) => ['shift-forms', dspId] as const
};

export const useShiftFormFileNames = (dspId: string | null, enabled: boolean) =>
  useQuery<ShiftFormFilesPayload>({
    queryKey: shiftFormQueryKeys.byDsp(dspId ?? ''),
    queryFn: async () => {
      const data = await shiftFormRepository.listForDsp(dspId as string);
      return { data };
    },
    enabled: Boolean(enabled && dspId)
  });

export const useExtractShiftForm = () =>
  useMutation({
    mutationFn: (variables: {
      dspId: string;
      clientId: string;
      file: File;
      timezone?: string;
    }) =>
      shiftFormRepository.extractForDsp(variables.dspId, {
        clientId: variables.clientId,
        file: variables.file,
        timezone: variables.timezone
      }),
    showToast: false
  });

export const useCreateVisitFromShiftForm = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: {
      dspId: string;
      payload: CreateVisitFromShiftFormPayload;
    }) =>
      shiftFormRepository.createVisitFromExtraction(
        variables.dspId,
        variables.payload
      ),
    showToast: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: visitsQueryKeyMap.allVisits()
      });
    }
  });
};

export type {
  CreateVisitFromShiftFormPayload,
  CreateVisitFromShiftFormResponse,
  ExtractShiftFormResponse
};
