import { useMutation, useQuery } from '@api/index';
import { useQueryClient, type UseQueryResult } from '@tanstack/react-query';

import { releaseUpdateQueryKeyMap } from './common/release-update.queryKey';
import { releaseUpdateRepository } from './repositories/release-update';

import type {
  CreateReleasePayload,
  DismissReleaseUpdatesPayload,
  MarkReleaseUpdateViewedPayload,
  ReleaseAdminDTO,
  ReleaseUpdateAdminListParams,
  ReleaseUpdateAdminListResponse,
  ReleaseDTO,
  UpdateReleasePayload
} from './types/release-update.dto';

export const useGetUnseenReleaseUpdates = (
  enabled = true
): UseQueryResult<ReleaseDTO[]> => {
  return useQuery({
    queryKey: releaseUpdateQueryKeyMap.unseen(),
    queryFn: () => releaseUpdateRepository.listUnseen(),
    enabled,
    refetchOnWindowFocus: true,
    retry: false,
    showToast: false
  });
};

export const useGetReleaseUpdates = (
  enabled = true
): UseQueryResult<ReleaseDTO[]> => {
  return useQuery({
    queryKey: releaseUpdateQueryKeyMap.list(),
    queryFn: () => releaseUpdateRepository.listAll(),
    enabled,
    retry: false,
    showToast: false
  });
};

export const useGetReleaseUpdatesAdmin = (
  params: ReleaseUpdateAdminListParams
): UseQueryResult<ReleaseUpdateAdminListResponse> => {
  return useQuery({
    queryKey: releaseUpdateQueryKeyMap.admin(params),
    queryFn: () => releaseUpdateRepository.listAdmin(params),
    retry: false,
    showToast: false
  });
};

export const useGetReleaseAdmin = (
  id: string,
  enabled = true
): UseQueryResult<ReleaseAdminDTO> => {
  return useQuery({
    queryKey: releaseUpdateQueryKeyMap.adminRelease(id),
    queryFn: () => releaseUpdateRepository.getAdmin(id),
    enabled: enabled && Boolean(id),
    retry: false,
    showToast: false
  });
};

export const useCreateReleaseAdmin = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['releaseUpdates', 'admin', 'create'],
    mutationFn: (data: CreateReleasePayload) =>
      releaseUpdateRepository.createAdmin(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: releaseUpdateQueryKeyMap.all
      });
    }
  });
};

export const useUpdateReleaseAdmin = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['releaseUpdates', 'admin', 'update', id],
    mutationFn: (data: UpdateReleasePayload) =>
      releaseUpdateRepository.updateAdmin(id, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: releaseUpdateQueryKeyMap.all
      });
    }
  });
};

export const useDeleteReleaseAdmin = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['releaseUpdates', 'admin', 'delete'],
    mutationFn: (id: string) => releaseUpdateRepository.deleteAdmin(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: releaseUpdateQueryKeyMap.all
      });
    }
  });
};

export const useUploadReleaseUpdateVideo = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['releaseUpdates', 'admin', 'video'],
    mutationFn: ({ updateId, video }: { updateId: string; video: File }) =>
      releaseUpdateRepository.uploadVideo(updateId, video),
    showToast: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: releaseUpdateQueryKeyMap.all
      });
    }
  });
};

export const useRemoveReleaseUpdateVideo = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['releaseUpdates', 'admin', 'remove-video'],
    mutationFn: (updateId: string) =>
      releaseUpdateRepository.removeVideo(updateId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: releaseUpdateQueryKeyMap.all
      });
    }
  });
};

export const useMarkReleaseUpdateViewed = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['releaseUpdates', 'viewed'],
    mutationFn: ({
      id,
      watched
    }: {
      id: string;
      watched?: boolean;
    } & MarkReleaseUpdateViewedPayload) =>
      releaseUpdateRepository.markViewed(id, { watched }),
    showToast: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: releaseUpdateQueryKeyMap.all
      });
    }
  });
};

export const useDismissReleaseUpdates = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['releaseUpdates', 'dismiss'],
    mutationFn: (data: DismissReleaseUpdatesPayload = {}) =>
      releaseUpdateRepository.dismiss(data),
    showToast: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: releaseUpdateQueryKeyMap.all
      });
    }
  });
};
