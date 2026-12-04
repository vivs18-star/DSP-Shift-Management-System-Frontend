import { useQuery } from '@tanstack/react-query';

import { auditLogQueryKeyMap } from './common/auditLog.queryKey';
import { auditLogRepository } from './repositories/auditLog';

export const useGetAuditLogs = (params: object, enabled = true) => {
  return useQuery({
    queryKey: auditLogQueryKeyMap.getAll(params),
    queryFn: () => auditLogRepository.getAll(params),
    enabled
  });
};

export const useGetAuditLogById = (id: string, enabled = true) => {
  return useQuery({
    queryKey: auditLogQueryKeyMap.getById(id),
    queryFn: () => auditLogRepository.getById(id),
    enabled: Boolean(id) && enabled
  });
};
