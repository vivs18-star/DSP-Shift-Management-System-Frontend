import { useQuery } from '@api/index';
import { offlineClockRepository } from '@api/repositories/offlineClock';

import type {
  OfflineClockEventDTO,
  OfflineClockEventListParams
} from '@api/types/offlineClock.dto';

export const offlineClockQueryKeys = {
  all: () => ['offline-clock-events'] as const,
  list: (params: OfflineClockEventListParams) =>
    [
      'offline-clock-events',
      params.status ?? '',
      params.dspId ?? '',
      params.visitId ?? ''
    ] as const
};

/**
 * Offline clock actions synced from DSP devices. Display-only for admin
 * views: a failure (e.g. a role without access) just yields no events so the
 * visit views keep rendering.
 */
export const useOfflineClockEvents = (
  params: OfflineClockEventListParams,
  enabled = true
) =>
  useQuery<OfflineClockEventDTO[]>({
    queryKey: offlineClockQueryKeys.list(params),
    queryFn: async () => {
      const response = await offlineClockRepository.listEvents(params);
      return { data: Array.isArray(response?.data) ? response.data : [] };
    },
    enabled,
    retry: false,
    staleTime: 60_000
  });
