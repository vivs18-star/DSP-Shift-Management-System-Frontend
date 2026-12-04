import { patientQueryKeyMap } from '@api/common/patient.queryKey';
import { shiftQueryKey } from '@api/common/shift.querykey';
import {
  useMutation,
  useQuery,
  UseQueryResult,
  type QueryEnvelope
} from '@api/index';
import { visitRepository } from '@api/repositories';
import {
  AllVisitsResponse,
  AiValidateSubmitPayload,
  AiValidationSubmitResult,
  BillingExportResponseDTO,
  BillingReportRowDTO,
  DashboardStatisticsDTO
} from '@api/types/visits.dto';
import { ACTION_ITEM_KEY_NAME } from '@features/admin/ActionCenter/api/query-keys';
import { useQueryClient } from '@tanstack/react-query';

import { getFormById } from '@/db';
import { secureDB } from '@/db/secureDataBase';
import {
  InfinitePageResponse,
  NewShiftSchemaType,
  ShiftImageRecord
} from '@/types';

import { visitsQueryKeyMap } from './common/visits.queryKey';
import { isNumericString } from './utils/checkNumeric';
import {
  LOCAL_VISITS_READ_TIMEOUT_MS,
  readLocalVisits
} from './utils/localVisitsQuery';
import { withTimeout } from './utils/withTimeout';

import type { ClientShiftHistory } from '@api/repositories/visit';

// const key = import.meta.env.VITE_SECRET_KEY;

export const base64ToFile = (base64: string, filename: string): File => {
  const arr = base64.split(',');
  const mime = arr[0].match(/:(.*?);/)?.[1] || 'image/png';
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  return new File([u8arr], filename, { type: mime });
};

/** Pass `showToast: false` when the caller renders its own success/error messaging. */
export const useCreateShift = (options?: { showToast?: boolean }) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: shiftQueryKey.createShift(),
    mutationFn: async (data: FormData) => {
      const response = await visitRepository.create(data);
      return response.data;
    },
    showToast: options?.showToast ?? true,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: patientQueryKeyMap.patientList()
      });
    }
  });
};

export const useUpsertBulkShift = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: shiftQueryKey.createBulkShift(),
    mutationFn: async (data: FormData) => {
      const response = await visitRepository.bulkUpsert(data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: patientQueryKeyMap.patientList()
      });
    }
  });
};

export const useLocalVisits = () => {
  return useQuery({
    queryKey: ['local-visits'],
    // Bounded read: a hung IndexedDB must not leave the shift gate pending.
    queryFn: readLocalVisits,
    staleTime: 0,
    networkMode: 'always'
  });
};

export const myActiveVisitQueryKey = (userId: string) =>
  ['my-active-visit', userId] as const;

/**
 * Server answer to "does this DSP have a RUNNING shift?" (`GET
 * /visit/me/active`, `data: visit | null`). The Clock In gate uses it to
 * settle as soon as the server says there is no running shift, instead of
 * waiting for the whole offline sync (#1045). Failures are ignored by callers
 * (the sync gate and its failsafe still apply), so it is not retried.
 */
export const useMyActiveVisit = (userId: string, enabled = true) => {
  return useQuery<Partial<NewShiftSchemaType> | null>({
    queryKey: myActiveVisitQueryKey(userId),
    queryFn: () => visitRepository.getMyActiveVisit(),
    enabled: enabled && Boolean(userId),
    retry: false,
    staleTime: 30_000,
    refetchOnWindowFocus: false
  });
};

export const useLocalStatistics = () => {
  return useQuery<DashboardStatisticsDTO | null>({
    queryKey: ['local-statistics'],
    queryFn: async () => {
      const data = await withTimeout(
        secureDB.get<DashboardStatisticsDTO>('statistics', 'user-dashboard'),
        LOCAL_VISITS_READ_TIMEOUT_MS,
        'Reading local statistics'
      );
      return { data };
    },
    staleTime: 0,
    networkMode: 'always'
  });
};

export const useFetchAllVisits = (
  enabled: boolean = false,
  params?: object
): UseQueryResult<InfinitePageResponse<AllVisitsResponse>> => {
  return useQuery<InfinitePageResponse<AllVisitsResponse>>({
    queryKey: visitsQueryKeyMap.allVisits(params),
    queryFn: async () => visitRepository.getAll<AllVisitsResponse>(params),
    enabled,
    staleTime: 0,
    retry: false
  });
};

export const useFetchUpdatedVisits = (
  lastSyncEpoch: number,
  enabled: boolean = false
) => {
  return useQuery({
    queryKey: ['fetch-updated-visits', lastSyncEpoch],
    queryFn: async () => {
      const response = await visitRepository.getUpdated(lastSyncEpoch);
      return response;
    },
    enabled: enabled && lastSyncEpoch > 0,
    staleTime: 0,
    cacheTime: 0,
    retry: false
  });
};

export const useFetchUserVisitStatistics = () => {
  return useQuery({
    queryKey: ['user-visit-statistics'],
    queryFn: async () => {
      const response = await visitRepository.getUserVisitStatistics();
      return response.data;
    },
    staleTime: 0,
    retry: false
  });
};

export const useFetchOrgVisitStatistics = () => {
  return useQuery({
    queryKey: ['org-visit-statistics'],
    queryFn: async () => {
      const response = await visitRepository.getOrgVisitStatistics();
      return response.data;
    },
    staleTime: 0,
    retry: false
  });
};

export interface ReportStatistics {
  totalShifts: number;
  totalHours: string;
  uniqueDsps: number;
  uniqueClients: number;
}

export const useFetchReportStatistics = (
  enabled: boolean = false,
  params?: object
): UseQueryResult<ReportStatistics> => {
  return useQuery<ReportStatistics>({
    queryKey: ['report-statistics', params],
    queryFn: async () => visitRepository.getReportStatistics(params),
    enabled,
    staleTime: 0,
    retry: false
  });
};

export const useGetVisitById = (
  params: { id: string | undefined; columns?: string[] },
  enabled: boolean = false
) => {
  return useQuery({
    queryKey: ['get-visit', params.id, params.columns],
    queryFn: async () => {
      const response = await visitRepository.getById(
        params.id!,
        params.columns
      );
      return response.data;
    },
    staleTime: 0,
    retry: false,
    enabled
  });
};

export const useGetLocalVisitById = (id: string, enabled: boolean = false) => {
  return useQuery<NewShiftSchemaType | null>({
    queryKey: ['get-local-visit', id],
    queryFn: async () => {
      const isNumeric = isNumericString(id);
      const localId = isNumeric ? Number(id) : id;
      const data = await getFormById(localId);
      if (data && data.image && Array.isArray(data.image)) {
        data.image = data.image.map((item: ShiftImageRecord) => {
          if (typeof item.file === 'string' && item.file.startsWith('data:')) {
            return {
              ...item,
              file: base64ToFile(item.file, item.key || 'image.png')
            };
          }
          return item;
        });
      }
      return { data };
    },
    staleTime: 0,
    retry: false,
    networkMode: 'always',
    enabled
  });
};

/** Pass `showToast: false` when the caller renders its own success/error messaging. */
export const useUpdateVisit = (options?: { showToast?: boolean }) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['update-visit'],
    mutationFn: async (data: {
      id: string;
      data: Partial<NewShiftSchemaType> | FormData;
    }) => {
      const response = await visitRepository.update(data.id, data.data);
      return response.data;
    },
    showToast: options?.showToast ?? true,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: patientQueryKeyMap.patientList()
      });
    }
  });
};

export const useValidateAiSubmit = () => {
  return useMutation({
    mutationKey: ['validate-ai-submit'],
    mutationFn: async ({
      visitId,
      ...payload
    }: AiValidateSubmitPayload & { visitId: string }) => {
      const response = await visitRepository.validateAiSubmit(visitId, payload);
      return response.data as AiValidationSubmitResult;
    }
  });
};

export const useApproveVisit = (options?: { showToast?: boolean }) => {
  const queryClient = useQueryClient();
  return useMutation({
    showToast: options?.showToast ?? true,
    mutationKey: ['approve-visit'],
    mutationFn: async ({
      id,
      serviceClassification
    }: {
      id: string;
      serviceClassification?: import('./types/visits.dto').eXPRESServiceClassification;
    }) => {
      const response = await visitRepository.approveVisit(
        id,
        serviceClassification
          ? { classification: serviceClassification }
          : {}
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: visitsQueryKeyMap.allVisits()
      });
    }
  });
};

export const useRejectVisit = (options?: { showToast?: boolean }) => {
  const queryClient = useQueryClient();
  return useMutation({
    showToast: options?.showToast ?? true,
    mutationKey: ['reject-visit'],
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const response = await visitRepository.rejectVisit(id, { reason });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: visitsQueryKeyMap.allVisits()
      });
    }
  });
};

export const useApproveMileageClaim = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['approve-mileage-claim'],
    mutationFn: async ({
      id,
      mileageClassification
    }: {
      id: string;
      mileageClassification: import('./types/visits.dto').eXPRESMileageClassification;
    }) => {
      const response = await visitRepository.approveMileageClaim(id, {
        classification: mileageClassification
      });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: visitsQueryKeyMap.allVisits()
      });
      queryClient.invalidateQueries({
        queryKey: [ACTION_ITEM_KEY_NAME.LIST]
      });
      queryClient.invalidateQueries({ queryKey: ['get-visit'] });
    }
  });
};

export const useRejectMileageClaim = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['reject-mileage-claim'],
    mutationFn: async ({
      id,
      rejectionReason
    }: {
      id: string;
      rejectionReason: string;
    }) => {
      const response = await visitRepository.rejectMileageClaim(id, {
        rejectionReason
      });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: visitsQueryKeyMap.allVisits()
      });
      queryClient.invalidateQueries({
        queryKey: [ACTION_ITEM_KEY_NAME.LIST]
      });
      queryClient.invalidateQueries({ queryKey: ['get-visit'] });
    }
  });
};

export const useFetchBillingReport = (
  enabled: boolean = false,
  params?: object
): UseQueryResult<{
  rows: BillingReportRowDTO[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}> => {
  return useQuery({
    queryKey: ['billing-report', params],
    queryFn: async () => {
      const response = await visitRepository.getBillingReport(params);
      return response;
    },
    enabled,
    staleTime: 0,
    retry: false
  });
};

export const useExportBillingReport = () => {
  return useMutation({
    mutationKey: ['export-billing-report'],
    // The Billing screen renders its own feedback, including the structured
    // 422 "not ready to bill" response.
    showToast: false,
    mutationFn: async (payload: {
      visitIds: string[];
      filters?: Record<string, unknown>;
      excludeFlagged?: boolean;
    }) => {
      const response = await visitRepository.exportBillingReport(payload);
      return response as unknown as {
        data: BillingExportResponseDTO;
        message: string;
      };
    }
  });
};

export const useGetClientShiftHistory = (
  params: { clientId: string; columns?: string[] },
  enabled: boolean = false
) => {
  return useQuery<ClientShiftHistory>({
    queryKey: ['history', params.clientId],
    queryFn: () => visitRepository.getClientShiftHistory(params),
    staleTime: 0,
    retry: false,
    enabled: !!params.clientId && enabled
  });
};

export const useGetClientQueue = (clientId: string) => {
  return useQuery({
    queryKey: shiftQueryKey.clientQueue(clientId),
    queryFn: async () => {
      const response = await visitRepository.getQueueForClient(clientId);
      return response.data;
    },
    enabled: !!clientId,
    refetchInterval: 10000
  });
};

export const useGetPendingHoursReport = (
  startDate: string,
  endDate: string
) => {
  return useQuery({
    queryKey: shiftQueryKey.pendingHoursReport(startDate, endDate),
    queryFn: async () => {
      const response = await visitRepository.getPendingHoursReport(
        startDate,
        endDate
      );
      return response.data;
    },
    enabled: !!startDate && !!endDate
  });
};

export const useToggleExternalTwoToOne = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['external-two-to-one', 'toggle'],
    showToast: false,
    mutationFn: ({ visitId, on }: { visitId: string; on: boolean }) =>
      visitRepository.toggleExternalTwoToOne(visitId, on),
    onSuccess: (response, { visitId, on }) => {
      queryClient.invalidateQueries({ queryKey: ['local-visits'] });
      const payload = response.data;
      if (
        payload &&
        typeof payload === 'object' &&
        'externalTwoToOne' in payload
      ) {
        queryClient.setQueryData<ExternalTwoToOneStatus>(
          ['external-two-to-one', visitId],
          (prev) => ({
            externalTwoToOne: Boolean(payload.externalTwoToOne),
            intervals: prev?.intervals ?? []
          })
        );
      } else {
        queryClient.setQueryData<ExternalTwoToOneStatus>(
          ['external-two-to-one', visitId],
          (prev) => ({
            externalTwoToOne: on,
            intervals: prev?.intervals ?? []
          })
        );
      }
      void queryClient.invalidateQueries({
        queryKey: ['external-two-to-one', visitId]
      });
    }
  });
};

export type ExternalTwoToOneStatus = {
  externalTwoToOne: boolean;
  internalTwoToOne?: boolean;
  intervals: { startedAt: string; endedAt: string | null }[];
};

export const useGetExternalTwoToOneStatus = (
  visitId: string,
  enabled = true
) => {
  return useQuery<ExternalTwoToOneStatus>({
    queryKey: ['external-two-to-one', visitId],
    queryFn: async (): Promise<QueryEnvelope<ExternalTwoToOneStatus>> => {
      const response = await visitRepository.getExternalTwoToOneStatus(visitId);
      return response;
    },
    enabled: enabled && !!visitId,
    refetchInterval: 30_000
  });
};
