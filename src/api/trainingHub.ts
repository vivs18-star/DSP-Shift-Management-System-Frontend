import {
  useQueryClient,
  type UseQueryResult,
  keepPreviousData
} from '@tanstack/react-query';
import axios, { isAxiosError } from 'axios';

import {
  TRAINING_HUB_KEYS_NAME,
  trainingHubQueryKeyMap
} from './common/trainingHub.queryKey';
import { trainingHubRepository } from './repositories/trainingHub';
import {
  TrainingContentDTO,
  TrainingContentListParams,
  TrainingContentListResponse,
  TrainingContentType,
  TrainingMediaDTO,
  UpsertTrainingContentPayload
} from './types/trainingHub.dto';
import { TimeoutError, withTimeout } from './utils/withTimeout';

import { useMutation, useQuery } from '.';

import type { ResponseData } from './types';

export const useGetTrainingHubAdminList = (
  params?: TrainingContentListParams
): UseQueryResult<TrainingContentListResponse> => {
  return useQuery({
    queryKey: trainingHubQueryKeyMap.adminList(params),
    queryFn: () => trainingHubRepository.listAdmin(params)
  });
};

export const useGetTrainingHubAdminDetail = (
  id: string,
  enabled = true
): UseQueryResult<TrainingContentDTO> => {
  return useQuery({
    queryKey: trainingHubQueryKeyMap.adminDetail(id),
    queryFn: () => trainingHubRepository.getAdmin(id),
    enabled: Boolean(id) && enabled
  });
};

export const useCreateTrainingContent = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['training-hub', 'create'],
    showToast: false,
    mutationFn: (data: UpsertTrainingContentPayload) =>
      trainingHubRepository.create(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [TRAINING_HUB_KEYS_NAME.ADMIN_LIST]
      });
      void queryClient.invalidateQueries({
        queryKey: [TRAINING_HUB_KEYS_NAME.LEARNER_LIST]
      });
      void queryClient.invalidateQueries({
        queryKey: [TRAINING_HUB_KEYS_NAME.LEARNER_RECENT]
      });
    }
  });
};

export const useUpdateTrainingContent = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['training-hub', 'update', id],
    showToast: false,
    mutationFn: (data: Partial<UpsertTrainingContentPayload>) =>
      trainingHubRepository.update(id, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [TRAINING_HUB_KEYS_NAME.ADMIN_LIST]
      });
      void queryClient.invalidateQueries({
        queryKey: trainingHubQueryKeyMap.adminDetail(id)
      });
      void queryClient.invalidateQueries({
        queryKey: [TRAINING_HUB_KEYS_NAME.LEARNER_LIST]
      });
      void queryClient.invalidateQueries({
        queryKey: [TRAINING_HUB_KEYS_NAME.LEARNER_RECENT]
      });
      void queryClient.invalidateQueries({
        queryKey: trainingHubQueryKeyMap.learnerDetail(id)
      });
      void queryClient.invalidateQueries({
        queryKey: trainingHubQueryKeyMap.adminPreviewMedia(id)
      });
    }
  });
};

export const usePublishTrainingContent = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['training-hub', 'publish'],
    showToast: false,
    mutationFn: (id: string) => trainingHubRepository.publish(id),
    onSuccess: (_data, id) => {
      void queryClient.invalidateQueries({
        queryKey: [TRAINING_HUB_KEYS_NAME.ADMIN_LIST]
      });
      void queryClient.invalidateQueries({
        queryKey: trainingHubQueryKeyMap.adminDetail(id)
      });
      void queryClient.invalidateQueries({
        queryKey: [TRAINING_HUB_KEYS_NAME.LEARNER_LIST]
      });
      void queryClient.invalidateQueries({
        queryKey: [TRAINING_HUB_KEYS_NAME.LEARNER_RECENT]
      });
    }
  });
};

export const useArchiveTrainingContent = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['training-hub', 'archive'],
    showToast: false,
    mutationFn: (id: string) => trainingHubRepository.archive(id),
    onSuccess: (_data, id) => {
      void queryClient.invalidateQueries({
        queryKey: [TRAINING_HUB_KEYS_NAME.ADMIN_LIST]
      });
      void queryClient.invalidateQueries({
        queryKey: trainingHubQueryKeyMap.adminDetail(id)
      });
      void queryClient.invalidateQueries({
        queryKey: [TRAINING_HUB_KEYS_NAME.LEARNER_LIST]
      });
      void queryClient.invalidateQueries({
        queryKey: [TRAINING_HUB_KEYS_NAME.LEARNER_RECENT]
      });
    }
  });
};

export const useUploadTrainingAsset = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['training-hub', 'upload'],
    showToast: false,
    mutationFn: ({
      id,
      file,
      kind
    }: {
      id: string;
      file: File;
      kind?: 'asset' | 'caption';
    }) => trainingHubRepository.uploadAsset(id, file, kind ?? 'asset'),
    onSuccess: (_data, { id }) => {
      void queryClient.invalidateQueries({
        queryKey: [TRAINING_HUB_KEYS_NAME.ADMIN_LIST]
      });
      void queryClient.invalidateQueries({
        queryKey: trainingHubQueryKeyMap.adminDetail(id)
      });
      void queryClient.invalidateQueries({
        queryKey: trainingHubQueryKeyMap.learnerDetail(id)
      });
      void queryClient.invalidateQueries({
        queryKey: trainingHubQueryKeyMap.learnerMedia(id)
      });
      void queryClient.invalidateQueries({
        queryKey: trainingHubQueryKeyMap.adminPreviewMedia(id)
      });
      void queryClient.invalidateQueries({
        queryKey: [TRAINING_HUB_KEYS_NAME.LEARNER_LIST]
      });
      void queryClient.invalidateQueries({
        queryKey: [TRAINING_HUB_KEYS_NAME.LEARNER_RECENT]
      });
    }
  });
};

export const useGetTrainingHubCatalog = (
  params?: TrainingContentListParams,
  enabled = true
): UseQueryResult<TrainingContentListResponse> => {
  return useQuery({
    queryKey: trainingHubQueryKeyMap.learnerList(params),
    queryFn: () => trainingHubRepository.listForMe(params),
    enabled,
    placeholderData: keepPreviousData
  });
};

export const useGetTrainingHubRecent = (
  limit = 8,
  enabled = true
): UseQueryResult<TrainingContentDTO[]> => {
  return useQuery({
    queryKey: trainingHubQueryKeyMap.learnerRecent(limit),
    queryFn: () => trainingHubRepository.listRecentForMe(limit),
    enabled
  });
};

/**
 * Upper bound for one learner detail / media request. Without it a request
 * the API never answers keeps `/training/videos/:id` on "Loading…" forever
 * (#1047); after the timeout the query fails and the page shows its
 * unavailable state with a retry.
 */
export const TRAINING_DETAIL_REQUEST_TIMEOUT_MS = 15_000;

/**
 * Upper bound for the whole lookup. The axios timeout only starts once the
 * request is sent; the auth interceptor (token decrypt, token refresh and the
 * retried request) runs before and around it, so the lookup as a whole is
 * bounded too and the page can never stay on its loading state.
 */
export const TRAINING_DETAIL_LOOKUP_TIMEOUT_MS = 30_000;

/**
 * One retry for transient failures only: a 404 (unpublished, wrong audience
 * or missing) or a request that already ran out of time will not change on a
 * second try, and retrying it would double how long the page shows loading.
 */
export function shouldRetryTrainingDetail(
  failureCount: number,
  error: Error
): boolean {
  if (failureCount >= 1) return false;
  if (isAxiosError(error)) {
    const status = error.response?.status;
    if (status === 400 || status === 401 || status === 403 || status === 404) {
      return false;
    }
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return false;
    }
  }
  if (error instanceof TimeoutError) return false;
  return true;
}

export const useGetTrainingHubDetail = (
  id: string,
  enabled = true,
  contentType?: TrainingContentType
): UseQueryResult<TrainingContentDTO> => {
  return useQuery({
    queryKey: contentType
      ? [...trainingHubQueryKeyMap.learnerDetail(id), contentType]
      : trainingHubQueryKeyMap.learnerDetail(id),
    queryFn: () => fetchTrainingDetailForMe(id, contentType),
    enabled: Boolean(id) && enabled,
    retry: shouldRetryTrainingDetail
  });
};

/**
 * A short numeric id (`/training/videos/1`) is a position link: content ids
 * are UUIDs, so `1` names the first item of that type the learner catalog
 * lists, `2` the second, and so on. Returns the 0-based index, or null when
 * the id is not a positive integer.
 */
export function trainingPositionIndex(id: string): number | null {
  const trimmed = String(id ?? '').trim();
  if (!/^\d{1,4}$/.test(trimmed)) return null;
  const position = Number(trimmed);
  return position >= 1 ? position - 1 : null;
}

/** Catalog page size used when resolving one item from the learner catalog. */
export const TRAINING_CATALOG_FALLBACK_LIMIT = 100;

/**
 * Failures the learner catalog cannot help with: a cancelled request (no
 * session) or one that already ran out of time — a second lookup would only
 * double how long the page shows loading.
 */
function canFallBackToCatalog(error: unknown): boolean {
  if (axios.isCancel(error)) return false;
  if (error instanceof TimeoutError) return false;
  if (isAxiosError(error)) {
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return false;
    }
    const status = error.response?.status;
    if (status === 401 || status === 403) return false;
  }
  return true;
}

/**
 * Learner detail for `/training/videos/:id` and `/training/resources/:id`.
 *
 * The detail endpoint (`GET /training-hub/me/:id`) is tried first. When it
 * fails (e.g. a 400 from the API's UUID validation for an id the catalog
 * itself linked to, or a transient 5xx), the page falls back to the item as
 * the learner catalog (`GET /training-hub/me`) lists it — the catalog row
 * carries the same DTO, including the signed `mediaUrl` for videos — so a
 * video the hub shows never dead-ends on "Content unavailable" (#1054).
 * When `contentType` is given and the id is a short position (`1`, `2`…,
 * see `trainingPositionIndex`), the item at that position among the catalog
 * items of that type is used (#1067).
 * The original error is rethrown when the catalog does not have the item.
 */
export async function fetchTrainingDetailForMe(
  id: string,
  contentType?: TrainingContentType
): Promise<ResponseData<TrainingContentDTO>> {
  try {
    return await withTimeout(
      trainingHubRepository.getForMe(id, {
        timeout: TRAINING_DETAIL_REQUEST_TIMEOUT_MS
      }),
      TRAINING_DETAIL_LOOKUP_TIMEOUT_MS,
      'Loading training content'
    );
  } catch (error) {
    if (!canFallBackToCatalog(error)) throw error;
    let item: TrainingContentDTO | undefined;
    try {
      const catalog = await withTimeout(
        trainingHubRepository.listForMe(
          { page: 1, limit: TRAINING_CATALOG_FALLBACK_LIMIT },
          { timeout: TRAINING_DETAIL_REQUEST_TIMEOUT_MS }
        ),
        TRAINING_DETAIL_LOOKUP_TIMEOUT_MS,
        'Loading training catalog'
      );
      const items = catalog?.data?.items ?? [];
      item = items.find((candidate) => String(candidate?.id) === String(id));
      const position = trainingPositionIndex(id);
      if (!item && contentType && position !== null) {
        item = items.filter(
          (candidate) => candidate?.contentType === contentType
        )[position];
      }
    } catch {
      item = undefined;
    }
    if (!item) throw error;
    return { success: true, message: 'Training content detail', data: item };
  }
}

/**
 * Content id to ask `GET /training-hub/me/:id/media` for on the video page,
 * or '' before the detail has resolved. Always the resolved item's own id,
 * so a position link like `/training/videos/1` never reaches the media
 * endpoint (#1054). The media request never blocks the page: the player
 * starts on the DTO's own `mediaUrl` / `externalUrl` and switches to the
 * freshly signed media URL when it arrives.
 */
export function trainingMediaLookupId(
  item: Pick<TrainingContentDTO, 'id'> | null | undefined
): string {
  return item?.id ? String(item.id) : '';
}

export const useGetTrainingHubMedia = (
  id: string,
  enabled = true
): UseQueryResult<TrainingMediaDTO> => {
  return useQuery({
    queryKey: trainingHubQueryKeyMap.learnerMedia(id),
    queryFn: () =>
      withTimeout(
        trainingHubRepository.getMediaForMe(id, {
          timeout: TRAINING_DETAIL_REQUEST_TIMEOUT_MS
        }),
        TRAINING_DETAIL_LOOKUP_TIMEOUT_MS,
        'Loading training media'
      ),
    enabled: Boolean(id) && enabled,
    retry: shouldRetryTrainingDetail
  });
};

/**
 * Admin preview media (any status). Pure read: the backend never publishes,
 * changes status or records tracking for this call. A short staleTime keeps it
 * in step with assets uploaded while the form is open; a 404 simply means the
 * content has no media yet, so it is not retried.
 */
export const useGetTrainingHubPreviewMedia = (
  id: string,
  enabled = true
): UseQueryResult<TrainingMediaDTO> => {
  return useQuery({
    queryKey: trainingHubQueryKeyMap.adminPreviewMedia(id),
    queryFn: () => trainingHubRepository.getPreviewMedia(id),
    enabled: Boolean(id) && enabled,
    staleTime: 30 * 1000,
    retry: false
  });
};
