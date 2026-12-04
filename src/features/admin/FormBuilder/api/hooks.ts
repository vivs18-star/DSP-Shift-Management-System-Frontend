import { useMutation, useQuery, type UseQueryResult } from '@api/index';
import { useQueryClient } from '@tanstack/react-query';

import { FORM_TEMPLATE_KEY_NAME, formTemplateQueryKeyMap } from './query-keys';
import { formTemplateRepository } from './repository';

import type {
  FormTemplateDTO,
  FormTemplateDetailResponse,
  FormTemplateVersionDTO,
  FormTemplateVersionSnapshotDTO,
  CreateFormTemplatePayload,
  UpdateFormTemplatePayload,
  UpdateVersionPayload,
  ListFormTemplatesFilters,
  PaginatedFormTemplates
} from './types';

export function useFormTemplateList(
  filters: ListFormTemplatesFilters = {},
  options?: { enabled?: boolean }
): UseQueryResult<FormTemplateDTO[]> {
  return useQuery({
    queryKey: formTemplateQueryKeyMap.list(filters),
    queryFn: async () => {
      const response = await formTemplateRepository.list(filters);
      return response;
    },
    staleTime: 0,
    enabled: options?.enabled !== false
  });
}

export function usePaginatedFormTemplateList(
  filters: ListFormTemplatesFilters = {},
  options?: { enabled?: boolean }
): UseQueryResult<PaginatedFormTemplates> {
  return useQuery({
    queryKey: formTemplateQueryKeyMap.list(filters),
    queryFn: async () => {
      const response = await formTemplateRepository.listPaginated(filters);
      return response;
    },
    staleTime: 0,
    enabled: options?.enabled !== false
  });
}

export function useFormTemplateDetail(
  id: string,
  options?: { enabled?: boolean }
): UseQueryResult<FormTemplateDetailResponse> {
  return useQuery({
    queryKey: formTemplateQueryKeyMap.detail(id),
    queryFn: async () => {
      const response = await formTemplateRepository.getById(id);
      return response;
    },
    enabled: !!id && options?.enabled !== false
  });
}

export function useFormTemplateVersions(
  id: string,
  options?: { enabled?: boolean }
): UseQueryResult<FormTemplateVersionDTO[]> {
  return useQuery({
    queryKey: formTemplateQueryKeyMap.versions(id),
    queryFn: async () => {
      const response = await formTemplateRepository.getVersions(id);
      return response;
    },
    enabled: !!id && options?.enabled !== false
  });
}

export function useFormTemplateVersionSnapshot(
  templateId: string,
  version: number | undefined,
  options?: { enabled?: boolean }
): UseQueryResult<FormTemplateVersionSnapshotDTO> {
  const enabled =
    !!templateId &&
    version != null &&
    version > 0 &&
    options?.enabled !== false;

  return useQuery({
    queryKey:
      enabled && version != null
        ? formTemplateQueryKeyMap.snapshot(templateId, version)
        : ['form-template-version-skip', templateId, version],
    queryFn: async () => {
      const response = await formTemplateRepository.getVersionSnapshot(
        templateId,
        version!
      );
      return response;
    },
    enabled
  });
}

export function useDiscardDraftVersion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      templateId,
      version
    }: {
      templateId: string;
      version: number;
    }) => formTemplateRepository.discardDraftVersion(templateId, version),
    showToast: false,
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: [FORM_TEMPLATE_KEY_NAME.LIST]
      });
      queryClient.invalidateQueries({
        queryKey: formTemplateQueryKeyMap.detail(variables.templateId)
      });
      queryClient.invalidateQueries({
        queryKey: formTemplateQueryKeyMap.versions(variables.templateId)
      });
      queryClient.removeQueries({
        queryKey: formTemplateQueryKeyMap.version(
          variables.templateId,
          variables.version
        )
      });
      queryClient.removeQueries({
        queryKey: formTemplateQueryKeyMap.snapshot(
          variables.templateId,
          variables.version
        )
      });
    }
  });
}

export function useCarePlanTemplateListForClient(
  clientId: string,
  options?: { enabled?: boolean }
): UseQueryResult<FormTemplateDTO[]> {
  return useQuery({
    queryKey: ['care-plan-templates-by-client', clientId],
    queryFn: async () => {
      const response =
        await formTemplateRepository.listCarePlansForClient(clientId);
      return response;
    },
    enabled: !!clientId && options?.enabled !== false
  });
}

export function useEmergencyPlanTemplateList(options?: {
  enabled?: boolean;
}): UseQueryResult<FormTemplateDTO[]> {
  return useQuery({
    queryKey: ['emergency-plan-templates'],
    queryFn: async () => {
      const response =
        await formTemplateRepository.listEmergencyPlanTemplates();
      return response;
    },
    enabled: options?.enabled !== false
  });
}

export function useCreateFormTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateFormTemplatePayload) =>
      formTemplateRepository.create(data),
    showToast: false,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [FORM_TEMPLATE_KEY_NAME.LIST]
      });
    }
  });
}

export function useUpdateFormTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data
    }: {
      id: string;
      data: UpdateFormTemplatePayload;
    }) => formTemplateRepository.update(id, data),
    showToast: false,
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: [FORM_TEMPLATE_KEY_NAME.LIST]
      });
      queryClient.invalidateQueries({
        queryKey: formTemplateQueryKeyMap.detail(variables.id)
      });
    }
  });
}

export function useUpdateVersion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      templateId,
      version,
      data
    }: {
      templateId: string;
      version: number;
      data: UpdateVersionPayload;
    }) => formTemplateRepository.updateVersion(templateId, version, data),
    showToast: false,
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: formTemplateQueryKeyMap.detail(variables.templateId)
      });
      queryClient.invalidateQueries({
        queryKey: formTemplateQueryKeyMap.versions(variables.templateId)
      });
      queryClient.invalidateQueries({
        queryKey: formTemplateQueryKeyMap.version(
          variables.templateId,
          variables.version
        )
      });
      queryClient.invalidateQueries({
        queryKey: formTemplateQueryKeyMap.snapshots(variables.templateId)
      });
    }
  });
}

export function usePublishFormTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string }) =>
      formTemplateRepository.publish(id, notes),
    showToast: false,
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: [FORM_TEMPLATE_KEY_NAME.LIST]
      });
      queryClient.invalidateQueries({
        queryKey: formTemplateQueryKeyMap.detail(variables.id)
      });
      queryClient.invalidateQueries({
        queryKey: formTemplateQueryKeyMap.versions(variables.id)
      });
      queryClient.invalidateQueries({
        queryKey: formTemplateQueryKeyMap.snapshots(variables.id)
      });
    }
  });
}

export function usePublishVersion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      templateId,
      version,
      notes
    }: {
      templateId: string;
      version: number;
      notes?: string;
    }) => formTemplateRepository.publishVersion(templateId, version, notes),
    showToast: false,
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: [FORM_TEMPLATE_KEY_NAME.LIST]
      });
      queryClient.invalidateQueries({
        queryKey: formTemplateQueryKeyMap.detail(variables.templateId)
      });
      queryClient.invalidateQueries({
        queryKey: formTemplateQueryKeyMap.versions(variables.templateId)
      });
      queryClient.invalidateQueries({
        queryKey: formTemplateQueryKeyMap.snapshots(variables.templateId)
      });
    }
  });
}

export function useRetireFormTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => formTemplateRepository.retire(id),
    showToast: false,
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({
        queryKey: [FORM_TEMPLATE_KEY_NAME.LIST]
      });
      queryClient.invalidateQueries({
        queryKey: formTemplateQueryKeyMap.detail(id)
      });
      queryClient.invalidateQueries({
        queryKey: formTemplateQueryKeyMap.versions(id)
      });
      queryClient.invalidateQueries({
        queryKey: formTemplateQueryKeyMap.snapshots(id)
      });
    }
  });
}

export function useCreateNewVersionFormTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => formTemplateRepository.createNewVersion(id),
    showToast: false,
    onSuccess: (_data, sourceTemplateId) => {
      queryClient.invalidateQueries({
        queryKey: [FORM_TEMPLATE_KEY_NAME.LIST]
      });
      queryClient.invalidateQueries({
        queryKey: formTemplateQueryKeyMap.detail(sourceTemplateId)
      });
      queryClient.invalidateQueries({
        queryKey: formTemplateQueryKeyMap.versions(sourceTemplateId)
      });
    }
  });
}
