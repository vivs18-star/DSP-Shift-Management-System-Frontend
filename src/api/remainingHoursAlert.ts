import { remainingHoursAlertRepository } from '@api/repositories/remainingHoursAlert';
import { UpsertRemainingHoursAlertSettingDTO } from '@api/types/remainingHoursAlert.dto';
import { useQueryClient } from '@tanstack/react-query';

import { useMutation, useQuery } from '.';

export const remainingHoursAlertQueryKeys = {
  all: () => ['remaining-hours-alerts'] as const
};

export const useGetRemainingHoursAlertSettings = (enabled = true) =>
  useQuery({
    queryKey: remainingHoursAlertQueryKeys.all(),
    queryFn: () => remainingHoursAlertRepository.getForOrg(),
    enabled,
    staleTime: 0
  });

export const useUpsertRemainingHoursAlertSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['remaining-hours-alerts', 'upsert'],
    mutationFn: (data: UpsertRemainingHoursAlertSettingDTO) =>
      remainingHoursAlertRepository.upsert(data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: remainingHoursAlertQueryKeys.all()
      });
    }
  });
};
