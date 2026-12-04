import { MEDICATION_SUPPORT_QUERY_KEYS } from '@api/common/medicationSupport.queryKey';
import { useMutation as useApiMutation } from '@api/index';
import { medicationSupportRepository } from '@api/repositories/medicationSupport';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type {
  CreateMedicationLogEntryPayload,
  CreateMedSupportSessionPayload
} from '@api/types/medicationSupport.dto';

export function useMedicationSupportAccess(patientId: string | undefined) {
  return useQuery({
    queryKey: MEDICATION_SUPPORT_QUERY_KEYS.access(patientId ?? ''),
    queryFn: () =>
      medicationSupportRepository.getAccessStatus(patientId as string),
    enabled: Boolean(patientId)
  });
}

export function useSetMedicationSupportEnabled() {
  const qc = useQueryClient();
  return useApiMutation({
    mutationFn: (params: { patientId: string; enabled: boolean }) =>
      medicationSupportRepository.setEnabled(params.patientId, params.enabled),
    onSuccess: (_data, params) => {
      void qc.invalidateQueries({
        queryKey: MEDICATION_SUPPORT_QUERY_KEYS.access(params.patientId)
      });
    }
  });
}

export function useGenerateMedicationSupportAccess() {
  const qc = useQueryClient();
  return useApiMutation({
    mutationFn: (patientId: string) =>
      medicationSupportRepository.generateAccess(patientId),
    onSuccess: (_data, patientId) => {
      void qc.invalidateQueries({
        queryKey: MEDICATION_SUPPORT_QUERY_KEYS.access(patientId)
      });
    }
  });
}

export function useRevokeMedicationSupportAccess() {
  const qc = useQueryClient();
  return useApiMutation({
    mutationFn: (patientId: string) =>
      medicationSupportRepository.revokeAccess(patientId),
    onSuccess: (_data, patientId) => {
      void qc.invalidateQueries({
        queryKey: MEDICATION_SUPPORT_QUERY_KEYS.access(patientId)
      });
    }
  });
}

export function useMedicationSupportEntries(
  patientId: string | undefined,
  date?: string
) {
  return useQuery({
    queryKey: MEDICATION_SUPPORT_QUERY_KEYS.entries(patientId ?? '', date),
    queryFn: () =>
      medicationSupportRepository.listEntries(patientId as string, date),
    enabled: Boolean(patientId)
  });
}

export function useCreateMedicationLogEntry(patientId: string) {
  const qc = useQueryClient();
  return useApiMutation({
    mutationFn: (payload: CreateMedicationLogEntryPayload) =>
      medicationSupportRepository.createStaffEntry(patientId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: ['medication-support', 'entries', patientId]
      });
    }
  });
}

export function useUpdateMedicationLogEntry(patientId: string) {
  const qc = useQueryClient();
  return useApiMutation({
    mutationFn: (params: {
      entryId: string;
      payload: CreateMedicationLogEntryPayload;
    }) =>
      medicationSupportRepository.updateStaffEntry(
        patientId,
        params.entryId,
        params.payload
      ),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: ['medication-support', 'entries', patientId]
      });
    }
  });
}

export function useDeleteMedicationLogEntry(patientId: string) {
  const qc = useQueryClient();
  return useApiMutation({
    mutationFn: (entryId: string) =>
      medicationSupportRepository.deleteStaffEntry(patientId, entryId),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: ['medication-support', 'entries', patientId]
      });
    }
  });
}

export function useVoidMedicationLogEntry(patientId: string) {
  const qc = useQueryClient();
  return useApiMutation({
    mutationFn: (params: { entryId: string; reason?: string }) =>
      medicationSupportRepository.voidEntry(
        patientId,
        params.entryId,
        params.reason
      ),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: ['medication-support', 'entries', patientId]
      });
    }
  });
}

export function useCreateMedSupportPublicSession() {
  return useMutation({
    mutationFn: (params: {
      accessToken: string;
      payload: CreateMedSupportSessionPayload;
    }) =>
      medicationSupportRepository.createPublicSession(
        params.accessToken,
        params.payload
      )
  });
}

export function useMedSupportPublicToday(
  accessToken: string | undefined,
  sessionToken: string | null,
  date?: string
) {
  return useQuery({
    queryKey: MEDICATION_SUPPORT_QUERY_KEYS.publicToday(
      accessToken ?? '',
      date
    ),
    queryFn: () =>
      medicationSupportRepository.getToday(
        accessToken as string,
        sessionToken as string,
        date
      ),
    enabled: Boolean(accessToken && sessionToken)
  });
}

export function useCreateMedSupportPublicEntry(accessToken: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (params: {
      sessionToken: string;
      payload: CreateMedicationLogEntryPayload;
    }) =>
      medicationSupportRepository.createPublicEntry(
        accessToken,
        params.sessionToken,
        params.payload
      ),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: MEDICATION_SUPPORT_QUERY_KEYS.publicToday(accessToken)
      });
    }
  });
}

export function useUpdateMedSupportPublicEntry(accessToken: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (params: {
      sessionToken: string;
      entryId: string;
      payload: CreateMedicationLogEntryPayload;
    }) =>
      medicationSupportRepository.updatePublicEntry(
        accessToken,
        params.sessionToken,
        params.entryId,
        params.payload
      ),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: MEDICATION_SUPPORT_QUERY_KEYS.publicToday(accessToken)
      });
    }
  });
}

export function useDeleteMedSupportPublicEntry(accessToken: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (params: { sessionToken: string; entryId: string }) =>
      medicationSupportRepository.deletePublicEntry(
        accessToken,
        params.sessionToken,
        params.entryId
      ),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: MEDICATION_SUPPORT_QUERY_KEYS.publicToday(accessToken)
      });
    }
  });
}
