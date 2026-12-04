import { UseQueryResult, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';

import { secureDB } from '@/db/secureDataBase';

import { CARE_COORDINATOR_KEYS } from './common/careCoordinator.queryKey';
import {
  patientQueryKeyMap,
  PATIENT_KEYS_NAME
} from './common/patient.queryKey';
import { patientRepository, type GetPatientListParams } from './repositories';
import { ClientDTO } from './types/client.dto';
import {
  AdjustPatientHoursPayload,
  ClientRelationsCallsHistoryResponse,
  CreateClientRelationsCallPayload,
  CreatePatientChecklistItemPayload,
  PatientChecklistState,
  PatientHoursBalanceSummary,
  PatientHoursHistoryResponse,
  PatientMilesBalanceSummary,
  PatientWritePayload,
  ReplacePatientChecklistPayload,
  UpdatePatientChecklistItemPayload
} from './types/patient.admin.dto';
import { IClient, IPatient } from './types/patient.dto';
import {
  PatientCarePlanDocumentFileDTO,
  PatientCarePlanDocumentsPayload
} from './types/patientCarePlanDocument.dto';
import {
  PatientRiskPlanFileDTO,
  PatientRiskPlansPayload
} from './types/patientRiskPlan.dto';
import { TimeoutError, withTimeout } from './utils/withTimeout';

import { useQuery, useMutation } from '.';

export const useGetPatientList = (
  params?: GetPatientListParams,
  options?: { enabled?: boolean }
): UseQueryResult<Partial<IPatient[]>> => {
  const queryEnabled = options?.enabled !== false;
  return useQuery({
    queryKey: patientQueryKeyMap.patientList(params),
    queryFn: async () => {
      const response = await patientRepository.getPatientList(params);
      const { data } = response.data;
      return { data };
    },
    enabled: navigator.onLine && queryEnabled
  });
};

/**
 * Upper bound for reading the offline client store. A hung IndexedDB read
 * (blocked upgrade, stuck key unwrap) must fail the query instead of leaving
 * My Clients on skeleton placeholders forever.
 */
export const PATIENTS_OFFLINE_READ_TIMEOUT_MS = 10_000;

export const useGetPatientListOffline = (): UseQueryResult<IClient[]> => {
  return useQuery({
    queryKey: [...patientQueryKeyMap.patientList(), 'offline'],
    queryFn: async () => {
      const response = await withTimeout(
        secureDB.getAll<IClient>('patients'),
        PATIENTS_OFFLINE_READ_TIMEOUT_MS,
        'Reading local clients'
      );
      return { data: response };
    },
    networkMode: 'always',
    enabled: true
  });
};

export const useCreatePatient = () => {
  const queryClient = useQueryClient();
  return useMutation({
    showToast: false,
    mutationFn: (data: PatientWritePayload) =>
      patientRepository.createPatient(data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: patientQueryKeyMap.patientList()
      });
      queryClient.invalidateQueries({ queryKey: [CARE_COORDINATOR_KEYS.LIST] });
    }
  });
};

/**
 * Upper bound for `GET /patient/:id` on the client detail page. Without it a
 * request that never answers keeps `/dsp/my-clients/:id` on its skeleton
 * forever (#1003); after the timeout the query falls back to the offline copy
 * or fails, and the page shows an error with a retry.
 */
export const CLIENT_DETAIL_REQUEST_TIMEOUT_MS = 15_000;

/** Upper bound for reading one client from the offline store. */
export const CLIENT_DETAIL_OFFLINE_READ_TIMEOUT_MS = 5_000;

/**
 * Upper bound for the whole client lookup. The request timeout above only
 * starts once axios sends the request; the auth interceptor (token decrypt,
 * token refresh and the retried request) runs before and around it, so the
 * lookup as a whole is bounded too and the page can never stay on its
 * skeleton (#1003).
 */
export const CLIENT_DETAIL_LOOKUP_TIMEOUT_MS = 30_000;

/**
 * Loads one client: from the API when online (caching the result on the
 * device), otherwise, or when the request fails at the network level, from the
 * offline store. Every await is bounded, so the query always settles.
 */
export async function fetchClientById(id: string): Promise<{ data: IClient }> {
  let requestError: unknown = null;

  if (navigator.onLine) {
    try {
      const response = await patientRepository.getPatientById(id, {
        timeout: CLIENT_DETAIL_REQUEST_TIMEOUT_MS
      });
      const client =
        (response.data as { data?: ClientDTO })?.data ??
        (response.data as ClientDTO | undefined);
      if (client?.id) {
        // Cache for offline use without holding the page on it: a blocked
        // IndexedDB would otherwise keep the query pending forever.
        void Promise.resolve()
          .then(() => secureDB.put('patients', client, client.id))
          .catch(() => undefined);
      }
      return response.data as { data: IClient };
    } catch (error) {
      if (!isAxiosError(error)) throw error;
      requestError = error;
    }
  }

  let local: ClientDTO | null = null;
  try {
    local = await withTimeout(
      secureDB.get<ClientDTO>('patients', id),
      CLIENT_DETAIL_OFFLINE_READ_TIMEOUT_MS,
      'Reading local client'
    );
  } catch (localError) {
    if (requestError) throw requestError;
    throw localError;
  }
  if (local) {
    return { data: local as unknown as IClient };
  }

  if (requestError) throw requestError;
  throw new Error('Client is not available offline');
}

export const useGetClientById = (
  id: string,
  enabled: boolean,
  options?: { refetchInterval?: number | false }
): UseQueryResult<IClient> => {
  return useQuery<IClient>({
    queryKey: patientQueryKeyMap.getClientById(id),
    queryFn: () =>
      withTimeout(
        fetchClientById(id),
        CLIENT_DETAIL_LOOKUP_TIMEOUT_MS,
        'Loading client'
      ),
    enabled: enabled && Boolean(id),
    networkMode: 'always',
    retry: shouldRetryClientById,
    refetchInterval: options?.refetchInterval
  });
};

/**
 * One retry for transient failures only: a 404 (client missing or not
 * assigned) or a request that already ran out of time will not change on a
 * second try, and retrying it would double how long the page shows its
 * skeleton.
 */
export function shouldRetryClientById(
  failureCount: number,
  error: unknown
): boolean {
  if (failureCount >= 1) return false;
  if (isAxiosError(error)) {
    const status = error.response?.status;
    if (status === 401 || status === 403 || status === 404) return false;
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return false;
    }
  }
  if (error instanceof TimeoutError) return false;
  return true;
}

export const useUpdatePatient = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: PatientWritePayload) =>
      patientRepository.updatePatient(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: patientQueryKeyMap.patientList()
      });
      queryClient.invalidateQueries({
        queryKey: patientQueryKeyMap.getClientById(id)
      });
      queryClient.invalidateQueries({ queryKey: [CARE_COORDINATOR_KEYS.LIST] });
    }
  });
};

/** Client Checklist tab: `GET /patient/:id/checklist-items`. */
export const useGetPatientChecklistItems = (
  patientId: string | null | undefined,
  enabled: boolean
): UseQueryResult<PatientChecklistState> =>
  useQuery<PatientChecklistState>({
    queryKey: patientQueryKeyMap.checklistItems(patientId ?? undefined),
    queryFn: () => patientRepository.getChecklistItems(patientId as string),
    enabled: enabled && Boolean(patientId) && navigator.onLine,
    refetchOnWindowFocus: false
  });

const onChecklistSaved = (
  queryClient: ReturnType<typeof useQueryClient>,
  patientId: string,
  state: PatientChecklistState | undefined
) => {
  if (state) {
    queryClient.setQueryData(patientQueryKeyMap.checklistItems(patientId), {
      carePlanLabels: state.carePlanLabels ?? [],
      carePlanCustomOptions: state.carePlanCustomOptions ?? []
    } satisfies PatientChecklistState);
  }
  queryClient.invalidateQueries({
    queryKey: patientQueryKeyMap.getClientById(patientId)
  });
};

/** Checklist tab save: `PUT /patient/:id/checklist-items` (whole list). */
export const useReplacePatientChecklist = () => {
  const queryClient = useQueryClient();
  return useMutation({
    showToast: false,
    mutationFn: async ({
      patientId,
      data
    }: {
      patientId: string;
      data: ReplacePatientChecklistPayload;
    }) => (await patientRepository.replaceChecklistItems(patientId, data)).data,
    onSuccess: (state, { patientId }) =>
      onChecklistSaved(queryClient, patientId, state)
  });
};

/** `POST /patient/:id/checklist-items` — add one item. */
export const useAddPatientChecklistItem = () => {
  const queryClient = useQueryClient();
  return useMutation({
    showToast: false,
    mutationFn: async ({
      patientId,
      data
    }: {
      patientId: string;
      data: CreatePatientChecklistItemPayload;
    }) => (await patientRepository.addChecklistItem(patientId, data)).data,
    onSuccess: (state, { patientId }) =>
      onChecklistSaved(queryClient, patientId, state)
  });
};

/** `PUT /patient/:id/checklist-items/:itemId` — update one item (document link). */
export const useUpdatePatientChecklistItem = () => {
  const queryClient = useQueryClient();
  return useMutation({
    showToast: false,
    mutationFn: async ({
      patientId,
      itemId,
      data
    }: {
      patientId: string;
      itemId: string;
      data: UpdatePatientChecklistItemPayload;
    }) =>
      (await patientRepository.updateChecklistItem(patientId, itemId, data))
        .data,
    onSuccess: (state, { patientId }) =>
      onChecklistSaved(queryClient, patientId, state)
  });
};

/** `DELETE /patient/:id/checklist-items/:itemId` — remove one item. */
export const useRemovePatientChecklistItem = () => {
  const queryClient = useQueryClient();
  return useMutation({
    showToast: false,
    mutationFn: async ({
      patientId,
      itemId,
      changeReason
    }: {
      patientId: string;
      itemId: string;
      changeReason?: string;
    }) =>
      (
        await patientRepository.removeChecklistItem(
          patientId,
          itemId,
          changeReason
        )
      ).data,
    onSuccess: (state, { patientId }) =>
      onChecklistSaved(queryClient, patientId, state)
  });
};

export const useDeleteClient = () => {
  return useMutation({
    mutationKey: patientQueryKeyMap.deleteClient(),
    showToast: false,
    mutationFn: async (id: string) => {
      return patientRepository.deleteClient(id);
    }
  });
};

export const useGetPatientRiskPlans = (
  patientId: string | null | undefined,
  enabled: boolean
): UseQueryResult<PatientRiskPlansPayload> => {
  return useQuery({
    queryKey: patientQueryKeyMap.riskPlans(patientId ?? ''),
    queryFn: async () => {
      if (!patientId) throw new Error('Missing patient id');
      const payload = await patientRepository.listRiskPlans(patientId);
      // useQuery wrapper returns res?.data — wrap payload so .files is preserved
      return { data: payload };
    },
    enabled: Boolean(enabled && patientId)
  });
};

export async function downloadPatientRiskPlan(
  patientId: string,
  fileId: string,
  fallbackFilename: string
): Promise<void> {
  const { blob, filename } = await patientRepository.downloadRiskPlanToBlob(
    patientId,
    fileId
  );
  const name =
    filename && filename !== 'download' ? filename : fallbackFilename;
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function fetchPatientRiskPlanBlob(
  patientId: string,
  fileId: string
): Promise<{ blob: Blob; filename: string }> {
  return patientRepository.downloadRiskPlanToBlob(patientId, fileId);
}

export const useGetPatientCarePlanDocuments = (
  patientId: string | null | undefined,
  enabled: boolean
): UseQueryResult<PatientCarePlanDocumentsPayload> => {
  return useQuery({
    queryKey: patientQueryKeyMap.carePlanDocuments(patientId ?? ''),
    queryFn: async () => {
      if (!patientId) throw new Error('Missing patient id');
      const payload = await patientRepository.listCarePlanDocuments(patientId);
      return { data: payload };
    },
    enabled: Boolean(enabled && patientId)
  });
};

export async function downloadPatientCarePlanDocument(
  patientId: string,
  fileId: string,
  fallbackFilename: string
): Promise<void> {
  const { blob, filename } =
    await patientRepository.downloadCarePlanDocumentToBlob(patientId, fileId);
  const name =
    filename && filename !== 'download' ? filename : fallbackFilename;
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function fetchPatientCarePlanDocumentBlob(
  patientId: string,
  fileId: string
): Promise<{ blob: Blob; filename: string }> {
  return patientRepository.downloadCarePlanDocumentToBlob(patientId, fileId);
}

export async function fetchPatientProfileImageBlob(
  patientId: string
): Promise<{ blob: Blob; filename: string }> {
  return patientRepository.downloadProfileImageToBlob(patientId);
}

export type { PatientRiskPlanFileDTO, PatientRiskPlansPayload };
export type { PatientCarePlanDocumentFileDTO, PatientCarePlanDocumentsPayload };
export const useGetClientHoursHistory = (
  clientId: string,
  page = 1,
  month?: string,
  enabled = true
) => {
  return useQuery<PatientHoursHistoryResponse>({
    queryKey: [...patientQueryKeyMap.hoursHistory(clientId, page), month ?? ''],
    queryFn: async () => {
      const response = await patientRepository.getAvailableHoursHistory(
        clientId,
        page,
        20,
        month
      );
      // useQuery wrapper returns queryFn result?.data (API envelope)
      return response.data;
    },
    enabled: enabled && Boolean(clientId),
    staleTime: 0,
    refetchOnMount: 'always'
  });
};

const invalidateClientHoursQueries = (
  queryClient: ReturnType<typeof useQueryClient>,
  clientId: string
) => {
  queryClient.invalidateQueries({
    queryKey: patientQueryKeyMap.getClientById(clientId)
  });
  queryClient.invalidateQueries({
    queryKey: [PATIENT_KEYS_NAME.HOURS_HISTORY, clientId]
  });
  queryClient.invalidateQueries({
    queryKey: patientQueryKeyMap.patientList()
  });
};

export const useAddClientHours = (clientId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    showToast: false,
    mutationFn: (data: AdjustPatientHoursPayload) =>
      patientRepository.addAvailableHours(clientId, data),
    onSuccess: () => invalidateClientHoursQueries(queryClient, clientId)
  });
};

export const useRemoveClientHours = (clientId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    showToast: false,
    mutationFn: (data: AdjustPatientHoursPayload) =>
      patientRepository.removeAvailableHours(clientId, data),
    onSuccess: () => invalidateClientHoursQueries(queryClient, clientId)
  });
};

export const useGetClientHoursBalance = (
  clientId: string,
  month?: string,
  enabled = true
) => {
  return useQuery<PatientHoursBalanceSummary>({
    queryKey: [PATIENT_KEYS_NAME.HOURS_HISTORY, clientId, 'balance', month],
    queryFn: async () => {
      const response = await patientRepository.getAvailableHoursBalance(
        clientId,
        month
      );
      return response.data;
    },
    enabled: enabled && Boolean(clientId),
    staleTime: 0,
    refetchOnMount: 'always'
  });
};

export interface PoolBalanceData {
  pools: Array<{
    poolKey: string;
    allocated: number;
    used: number;
    remaining: number;
  }>;
  totalAvailable: number;
  totalUsedByRg: number;
  totalAvailableForRg: number;
}

export const useGetClientPoolBalances = (
  clientId: string,
  month?: string,
  enabled = true
) => {
  return useQuery<PoolBalanceData>({
    queryKey: ['pool-balances', clientId, month],
    queryFn: async () => {
      const response = await patientRepository.getPoolBalances(clientId, month);
      return response.data;
    },
    enabled: enabled && Boolean(clientId),
    staleTime: 0,
    refetchOnMount: 'always'
  });
};

export const useUpsertPoolAllocations = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['pool-allocations', 'upsert'],
    showToast: false,
    mutationFn: ({
      clientId,
      allocations
    }: {
      clientId: string;
      allocations: Array<{ poolKey: string; monthlyAllocation: number }>;
    }) => patientRepository.upsertPoolAllocations(clientId, allocations),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['pool-balances', variables.clientId]
      });
    }
  });
};

export const useGetClientAvailableMilesBalance = (
  clientId: string,
  month?: string,
  enabled = true
) => {
  return useQuery<PatientMilesBalanceSummary>({
    queryKey: [PATIENT_KEYS_NAME.MILES_HISTORY, clientId, 'balance', month],
    queryFn: async () => {
      const response = await patientRepository.getAvailableMilesBalance(
        clientId,
        month
      );
      return response.data;
    },
    enabled: enabled && Boolean(clientId),
    staleTime: 0,
    refetchOnMount: 'always'
  });
};

export const useGetClientRelationsCalls = (
  clientId: string,
  page = 1,
  enabled = true
) => {
  return useQuery<ClientRelationsCallsHistoryResponse>({
    queryKey: patientQueryKeyMap.relationsCalls(clientId, page),
    queryFn: async () => {
      const response = await patientRepository.getClientRelationsCalls(
        clientId,
        page,
        20
      );
      return response.data;
    },
    enabled: enabled && Boolean(clientId),
    staleTime: 0,
    refetchOnMount: 'always'
  });
};

const invalidateClientRelationsCallQueries = (
  queryClient: ReturnType<typeof useQueryClient>,
  clientId: string
) => {
  queryClient.invalidateQueries({
    queryKey: patientQueryKeyMap.getClientById(clientId)
  });
  queryClient.invalidateQueries({
    queryKey: [PATIENT_KEYS_NAME.RELATIONS_CALLS, clientId]
  });
  queryClient.invalidateQueries({
    queryKey: patientQueryKeyMap.patientList()
  });
};

export const useCreateClientRelationsCall = (clientId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateClientRelationsCallPayload) =>
      patientRepository.createClientRelationsCall(clientId, data),
    onSuccess: () => invalidateClientRelationsCallQueries(queryClient, clientId)
  });
};

export const useSendShiftForm = (clientId: string) => {
  return useMutation({
    mutationFn: (data: { dspIds: string[] }) =>
      patientRepository.sendShiftForm(clientId, data)
  });
};

/** POST /patient/extract-from-document — errors are shown inline by the caller. */
export const useExtractClientFromDocument = () => {
  return useMutation({
    mutationKey: ['patient', 'extract-from-document'],
    showToast: false,
    mutationFn: (file: File) => patientRepository.extractFromDocument(file)
  });
};

export type ClientAuditExportPayload = {
  chats?: boolean;
  notes?: boolean;
  shifts?: boolean;
  files?: boolean;
  format?: 'zip' | 'csv';
};

function triggerAuditDownload(blob: Blob, filename: string): void {
  const safeName = filename || 'audit.zip';
  const mime = safeName.toLowerCase().endsWith('.csv')
    ? 'text/csv;charset=utf-8'
    : 'application/zip';
  const downloadBlob =
    blob.type === mime ? blob : new Blob([blob], { type: mime });
  const url = URL.createObjectURL(downloadBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  a.style.visibility = 'hidden';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function exportClientAuditPackage(
  clientId: string,
  payload: ClientAuditExportPayload
): Promise<void> {
  const { blob, filename } = await patientRepository.exportClientAudit(
    clientId,
    payload
  );
  triggerAuditDownload(blob, filename);
}

export type BulkClientAuditExportPayload = {
  clientIds: string[];
  chats?: boolean;
  notes?: boolean;
  shifts?: boolean;
  files?: boolean;
};

export async function exportBulkClientAuditPackage(
  payload: BulkClientAuditExportPayload
): Promise<void> {
  const { blob, filename } =
    await patientRepository.exportBulkClientAudit(payload);
  triggerAuditDownload(blob, filename || 'clients_audit.zip');
}
