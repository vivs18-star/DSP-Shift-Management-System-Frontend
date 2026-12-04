import { patientQueryKeyMap } from '@api/common/patient.queryKey';
import { useMutation, useQuery } from '@api/index';
import { useQueryClient } from '@tanstack/react-query';

import {
  formSubmissionRepository,
  type ListFormSubmissionsFilters,
  type PaginatedFormSubmissions
} from './submission-repository';

const SUBMISSION_QUERY_KEY = 'form-submissions-list';

const invalidateCarePlanQueries = (
  queryClient: ReturnType<typeof useQueryClient>
) => {
  queryClient.invalidateQueries({ queryKey: [SUBMISSION_QUERY_KEY] });
  queryClient.invalidateQueries({
    queryKey: ['client-care-plan-submissions']
  });
  queryClient.invalidateQueries({
    queryKey: ['dsp-client-care-plan-submissions']
  });
  queryClient.invalidateQueries({
    queryKey: patientQueryKeyMap.patientList()
  });
};

export function useFormSubmissions(filters: ListFormSubmissionsFilters = {}) {
  const result = useQuery({
    queryKey: [SUBMISSION_QUERY_KEY, filters],
    queryFn: async () => {
      const response = await formSubmissionRepository.list(filters);
      return response;
    },
    staleTime: 30_000,
    retry: false
  });

  return {
    ...result,
    data: result.data as PaginatedFormSubmissions | undefined
  };
}

export function useFormSubmissionDetail(id: string, enabled = true) {
  return useQuery({
    queryKey: ['form-submission-detail', id],
    queryFn: async () => {
      const response = await formSubmissionRepository.getById(id);
      return response;
    },
    enabled: Boolean(id && enabled)
  });
}

export function useCreateFormSubmission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (
      payload: Parameters<typeof formSubmissionRepository.create>[0]
    ) => formSubmissionRepository.create(payload),
    showToast: false,
    onSuccess: () => {
      invalidateCarePlanQueries(queryClient);
    }
  });
}

export function useClientCarePlanSubmissions(clientId: string, enabled = true) {
  return useQuery({
    queryKey: ['client-care-plan-submissions', clientId],
    queryFn: async () => {
      const response =
        await formSubmissionRepository.getClientCarePlans(clientId);
      return response;
    },
    enabled: Boolean(clientId && enabled)
  });
}

export function useDspClientCarePlanSubmissions(
  clientId: string,
  enabled = true
) {
  return useQuery({
    queryKey: ['dsp-client-care-plan-submissions', clientId],
    queryFn: async () => {
      const response =
        await formSubmissionRepository.getDspClientCarePlans(clientId);
      return response;
    },
    enabled: Boolean(clientId && enabled)
  });
}

export function useUpdateFormSubmission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload
    }: {
      id: string;
      payload: Parameters<typeof formSubmissionRepository.update>[1];
    }) => formSubmissionRepository.update(id, payload),
    showToast: false,
    onSuccess: () => {
      invalidateCarePlanQueries(queryClient);
    }
  });
}

export function useDeleteFormSubmission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => formSubmissionRepository.remove(id),
    showToast: false,
    onSuccess: () => {
      invalidateCarePlanQueries(queryClient);
    }
  });
}
