import { useMutation, useQuery, type UseQueryResult } from '@api/index';
import { useQueryClient } from '@tanstack/react-query';

import { formFolderQueryKeys } from './form-folder-query-keys';
import { formFolderRepository } from './form-folder-repository';
import { FORM_TEMPLATE_KEY_NAME } from './query-keys';

import type {
  FormFolderDTO,
  CreateFormFolderPayload,
  UpdateFormFolderPayload,
  MoveTemplatePayload,
  BulkMoveTemplatePayload,
  FolderContentsResponse
} from './form-folder-types';

function invalidateFormFolderQueries(
  queryClient: ReturnType<typeof useQueryClient>
) {
  queryClient.invalidateQueries({ queryKey: formFolderQueryKeys.all });
}

function invalidateFormTemplateList(
  queryClient: ReturnType<typeof useQueryClient>
) {
  queryClient.invalidateQueries({
    queryKey: [FORM_TEMPLATE_KEY_NAME.LIST]
  });
}

export function useFormFolderList(options?: {
  enabled?: boolean;
}): UseQueryResult<FormFolderDTO[]> {
  return useQuery({
    queryKey: formFolderQueryKeys.list(),
    queryFn: () => formFolderRepository.list(),
    staleTime: 0,
    enabled: options?.enabled !== false
  });
}

export function useFormFolderTree(options?: {
  enabled?: boolean;
}): UseQueryResult<FormFolderDTO[]> {
  return useQuery({
    queryKey: formFolderQueryKeys.tree(),
    queryFn: () => formFolderRepository.tree(),
    staleTime: 0,
    enabled: options?.enabled !== false
  });
}

export function useFormFolderById(
  id: string,
  options?: { enabled?: boolean }
): UseQueryResult<FormFolderDTO> {
  return useQuery({
    queryKey: formFolderQueryKeys.detail(id),
    queryFn: () => formFolderRepository.getById(id),
    enabled: !!id && options?.enabled !== false
  });
}

export function useFormFolderContents(
  id: string,
  params?: Record<string, string | number | boolean>,
  options?: { enabled?: boolean }
): UseQueryResult<FolderContentsResponse> {
  return useQuery({
    queryKey: [...formFolderQueryKeys.contents(id), params],
    queryFn: () => formFolderRepository.contents(id, params),
    staleTime: 0,
    enabled: !!id && options?.enabled !== false
  });
}

export function useCreateFormFolder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateFormFolderPayload) =>
      formFolderRepository.create(data),
    showToast: false,
    onSuccess: () => {
      invalidateFormFolderQueries(queryClient);
      invalidateFormTemplateList(queryClient);
    }
  });
}

export function useUpdateFormFolder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateFormFolderPayload }) =>
      formFolderRepository.update(id, data),
    showToast: false,
    onSuccess: (_data, variables) => {
      invalidateFormFolderQueries(queryClient);
      invalidateFormTemplateList(queryClient);
      queryClient.invalidateQueries({
        queryKey: formFolderQueryKeys.detail(variables.id)
      });
    }
  });
}

export function useDeleteFormFolder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => formFolderRepository.remove(id),
    showToast: false,
    onSuccess: () => {
      invalidateFormFolderQueries(queryClient);
      invalidateFormTemplateList(queryClient);
    }
  });
}

export function useMoveTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      templateId,
      data
    }: {
      templateId: string;
      data: MoveTemplatePayload;
    }) => formFolderRepository.moveTemplate(templateId, data),
    showToast: false,
    onSuccess: () => {
      invalidateFormFolderQueries(queryClient);
      invalidateFormTemplateList(queryClient);
    }
  });
}

export function useBulkMoveTemplates() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: BulkMoveTemplatePayload) =>
      formFolderRepository.bulkMoveTemplates(data),
    showToast: false,
    onSuccess: () => {
      invalidateFormFolderQueries(queryClient);
      invalidateFormTemplateList(queryClient);
    }
  });
}
