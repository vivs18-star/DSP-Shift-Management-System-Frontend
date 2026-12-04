import { useQuery } from '@tanstack/react-query';

import { activityLogQueryKeyMap } from './common/activityLog.queryKey';
import { activityLogRepository } from './repositories/activityLog';

export const useGetActivityLogs = (params: object) => {
  return useQuery({
    queryKey: activityLogQueryKeyMap.getAll(params),
    queryFn: () => activityLogRepository.getAll(params)
  });
};

export const useGetActivityLogById = (id: string, enabled = true) => {
  return useQuery({
    queryKey: activityLogQueryKeyMap.getById(id),
    queryFn: () => activityLogRepository.getById(id),
    enabled: Boolean(id) && enabled
  });
};
