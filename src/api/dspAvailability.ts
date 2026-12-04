import { dspAvailabilityQueryKeyMap } from '@api/common/dspAvailability.queryKey';
import { dspAvailabilityRepository } from '@api/repositories/dspAvailability';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { UpsertDspAvailabilityPayload } from '@api/types/dspAvailability.dto';

export { DSP_AVAILABILITY_KEYS } from '@api/common/dspAvailability.queryKey';

export const useDspAvailabilityByDsp = (dspId?: string) =>
  useQuery({
    queryKey: dspAvailabilityQueryKeyMap.byDsp(dspId ?? ''),
    queryFn: async () => {
      const res = await dspAvailabilityRepository.getByDspId(dspId!);
      return res.data ?? null;
    },
    enabled: Boolean(dspId)
  });

export const useConfiguredDspAvailabilityIds = (enabled = true) =>
  useQuery({
    queryKey: dspAvailabilityQueryKeyMap.configuredDspIds(),
    queryFn: async () => {
      const res = await dspAvailabilityRepository.getConfiguredDspIds();
      return res.data ?? [];
    },
    enabled
  });

export const useUpsertDspAvailability = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpsertDspAvailabilityPayload) =>
      dspAvailabilityRepository.upsert(payload),
    onSuccess: (_data, variables) => {
      void qc.invalidateQueries({
        queryKey: dspAvailabilityQueryKeyMap.all()
      });
      void qc.invalidateQueries({
        queryKey: dspAvailabilityQueryKeyMap.byDsp(variables.dspId)
      });
    }
  });
};
