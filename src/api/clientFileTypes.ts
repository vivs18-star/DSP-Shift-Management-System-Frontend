import { useMutation, useQuery } from '@api/index';
import { clientFileTypesRepository } from '@api/repositories/clientFileTypes';
import {
  ClientFileTypesQueryDTO,
  ClientFileTypeWriteDTO
} from '@api/types/clientFileType.dto';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';

export const clientFileTypeQueryKeys = {
  all: (includeInactive = false) =>
    ['client-file-types', includeInactive ? 'all' : 'active'] as const,
  paginated: (params: ClientFileTypesQueryDTO) =>
    ['client-file-types', 'paginated', params] as const,
  requiredGaps: (clientId?: string | null) =>
    ['client-file-types', 'required-gaps', clientId] as const
};

export const useGetClientFileTypes = (
  includeInactive = false,
  enabled = true
) =>
  useQuery({
    queryKey: clientFileTypeQueryKeys.all(includeInactive),
    queryFn: () => clientFileTypesRepository.getAll(includeInactive),
    enabled,
    staleTime: 0
  });

export const useGetClientFileTypesPaginated = (
  params: ClientFileTypesQueryDTO
) =>
  useQuery({
    queryKey: clientFileTypeQueryKeys.paginated(params),
    queryFn: () => clientFileTypesRepository.getPaginated(params),
    placeholderData: keepPreviousData,
    staleTime: 0
  });

export const useCreateClientFileType = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['client-file-types', 'create'],
    mutationFn: (data: ClientFileTypeWriteDTO) =>
      clientFileTypesRepository.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['client-file-types']
      });
    }
  });
};

export const useUpdateClientFileType = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['client-file-types', 'update'],
    mutationFn: ({
      id,
      data
    }: {
      id: string;
      data: Partial<ClientFileTypeWriteDTO>;
    }) => clientFileTypesRepository.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['client-file-types']
      });
    }
  });
};

export const useDeleteClientFileType = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['client-file-types', 'delete'],
    mutationFn: (id: string) => clientFileTypesRepository.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['client-file-types']
      });
    }
  });
};

export const useGetRequiredFileGaps = (
  clientId?: string | null,
  enabled = true
) =>
  useQuery({
    queryKey: clientFileTypeQueryKeys.requiredGaps(clientId),
    queryFn: () =>
      clientFileTypesRepository.getRequiredFileGaps(clientId ?? ''),
    enabled: enabled && Boolean(clientId),
    staleTime: 0
  });
