import { store } from '@redux/store';
import { useQueryClient, type UseQueryResult } from '@tanstack/react-query';

import {
  ANNOUNCEMENT_KEYS_NAME,
  announcementQueryKeyMap
} from './common/announcement.queryKey';
import { announcementRepository } from './repositories/announcement';
import {
  AnnouncementCommentDTO,
  AnnouncementDashboardSummaryResponse,
  AnnouncementDetailDTO,
  AnnouncementEngagementDTO,
  AnnouncementListParams,
  AnnouncementListResponse,
  AnnouncementMyDTO,
  AnnouncementPendingAcknowledgementDTO,
  AnnouncementReactionEmoji,
  AnnouncementReactionListsDTO,
  AnnouncementViewerListsDTO,
  CreateAnnouncementPayload,
  UpdateAnnouncementPayload
} from './types/announcement.dto';
import {
  readCachedMyAnnouncements,
  withoutExpiredImageUrls,
  writeCachedMyAnnouncements
} from './utils/myAnnouncementsCache';
import {
  loadMyAnnouncementsBounded,
  normalizeMyAnnouncementsEnvelope,
  shouldRetryMyAnnouncements
} from './utils/myAnnouncementsQuery';
import { preserveAnnouncementImageUrls } from './utils/preserveAnnouncementImageUrls';

import { useMutation, useQuery } from '.';

/** Admin: paginated announcements list (System Settings–style table). */
export const useGetAnnouncementsAdmin = (
  params?: AnnouncementListParams
): UseQueryResult<AnnouncementListResponse> => {
  return useQuery({
    queryKey: announcementQueryKeyMap.list(params),
    queryFn: () => announcementRepository.list(params)
  });
};

/** Admin: single announcement detail — targets, reaction breakdown, comment/viewer counts. */
export const useGetAnnouncementById = (
  id: string,
  enabled = true
): UseQueryResult<AnnouncementDetailDTO> => {
  return useQuery({
    queryKey: announcementQueryKeyMap.detail(id),
    queryFn: () => announcementRepository.getById(id),
    enabled: Boolean(id) && enabled
  });
};

/** Admin: Opened vs Pending user lists for an announcement. */
export const useGetAnnouncementViewers = (
  id: string,
  enabled = true
): UseQueryResult<AnnouncementViewerListsDTO> => {
  return useQuery({
    queryKey: announcementQueryKeyMap.viewers(id),
    queryFn: () => announcementRepository.getViewers(id),
    enabled: Boolean(id) && enabled
  });
};

/** Admin/Superadmin: named users grouped by reaction emoji. */
export const useGetAnnouncementReactions = (
  id: string,
  enabled = true
): UseQueryResult<AnnouncementReactionListsDTO> => {
  return useQuery({
    queryKey: announcementQueryKeyMap.reactions(id),
    queryFn: () => announcementRepository.getReactions(id),
    enabled: Boolean(id) && enabled
  });
};

/** Admin dashboard: recent active announcements with engagement counts. */
export const useGetAnnouncementsDashboardSummary = (
  limit = 5,
  enabled = true
): UseQueryResult<AnnouncementDashboardSummaryResponse> => {
  return useQuery({
    queryKey: announcementQueryKeyMap.dashboardSummary(limit),
    queryFn: () => announcementRepository.getDashboardSummary(limit),
    enabled,
    staleTime: 60_000
  });
};

/** Admin: engagement drill-down with user lists per bucket. */
export const useGetAnnouncementEngagement = (
  id: string,
  enabled = true
): UseQueryResult<AnnouncementEngagementDTO> => {
  return useQuery({
    queryKey: announcementQueryKeyMap.engagement(id),
    queryFn: () => announcementRepository.getEngagement(id),
    enabled: Boolean(id) && enabled
  });
};

/** Admin + targeted end-user comment thread on an announcement. */
export const useGetAnnouncementComments = (
  id: string,
  enabled = true
): UseQueryResult<AnnouncementCommentDTO[]> => {
  return useQuery({
    queryKey: announcementQueryKeyMap.comments(id),
    queryFn: () => announcementRepository.listComments(id),
    enabled: Boolean(id) && enabled
  });
};

/** Signed-in user id, read at call time (the feed cache is keyed by it). */
const currentUserId = (): string | undefined => store.getState().user?.id;

/** DSP/end-user feed — targeted + org-wide announcements for the current user. */
export const useGetMyAnnouncements = (
  enabled = true
): UseQueryResult<AnnouncementMyDTO[]> => {
  return useQuery({
    queryKey: announcementQueryKeyMap.myList(),
    // Bound the whole call (token read, refresh queue, request) so the DSP
    // Main card always settles into content, empty or error (#1025).
    queryFn: async () => {
      const userId = currentUserId();
      const envelope = normalizeMyAnnouncementsEnvelope<AnnouncementMyDTO>(
        await loadMyAnnouncementsBounded(() =>
          announcementRepository.listForMe()
        )
      );
      writeCachedMyAnnouncements(userId, envelope.data);
      return envelope;
    },
    // Paint the feed this tab last loaded straight away (a reload or the
    // 404 page's "Go To Dashboard" starts the app over) instead of grey
    // placeholders while `GET /announcements/me` answers again; it is dated
    // by when it was saved, so it is refetched in the background (#1055).
    initialData: () => {
      const cached = readCachedMyAnnouncements<AnnouncementMyDTO>(
        currentUserId()
      );
      return cached ? withoutExpiredImageUrls(cached.rows) : undefined;
    },
    initialDataUpdatedAt: () =>
      readCachedMyAnnouncements<AnnouncementMyDTO>(currentUserId())?.savedAt,
    enabled,
    retry: shouldRetryMyAnnouncements,
    // Reaction updates refetch this list. Each response signs a new image URL
    // for the same file; keep the URL already painted so cards do not reload.
    structuralSharing: preserveAnnouncementImageUrls
  });
};

/** DSP: announcements requiring explicit acknowledgement (highest priority first). */
export const useGetPendingAcknowledgements = (
  enabled = true
): UseQueryResult<AnnouncementPendingAcknowledgementDTO[]> => {
  return useQuery({
    queryKey: announcementQueryKeyMap.pendingAcknowledgements(),
    queryFn: () => announcementRepository.listPendingAcknowledgements(),
    enabled,
    refetchOnWindowFocus: true,
    retry: false,
    showToast: false
  });
};

export const useAcknowledgeAnnouncement = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['announcements', 'acknowledge'],
    mutationFn: (id: string) => announcementRepository.acknowledge(id),
    showToast: false,
    onSuccess: (_data, id) => {
      void queryClient.invalidateQueries({
        queryKey: announcementQueryKeyMap.pendingAcknowledgements()
      });
      void queryClient.invalidateQueries({
        queryKey: announcementQueryKeyMap.myList()
      });
      void queryClient.invalidateQueries({
        queryKey: announcementQueryKeyMap.engagement(id)
      });
    }
  });
};

export const useCreateAnnouncement = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['announcements', 'create'],
    mutationFn: (data: CreateAnnouncementPayload) =>
      announcementRepository.create(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [ANNOUNCEMENT_KEYS_NAME.LIST]
      });
      void queryClient.invalidateQueries({
        queryKey: [ANNOUNCEMENT_KEYS_NAME.DASHBOARD_SUMMARY]
      });
    }
  });
};

export const useUpdateAnnouncement = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['announcements', 'update', id],
    mutationFn: (data: UpdateAnnouncementPayload) =>
      announcementRepository.update(id, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [ANNOUNCEMENT_KEYS_NAME.LIST]
      });
      void queryClient.invalidateQueries({
        queryKey: announcementQueryKeyMap.detail(id)
      });
      void queryClient.invalidateQueries({
        queryKey: [ANNOUNCEMENT_KEYS_NAME.DASHBOARD_SUMMARY]
      });
      void queryClient.invalidateQueries({
        queryKey: announcementQueryKeyMap.engagement(id)
      });
    }
  });
};

export const useDeleteAnnouncement = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['announcements', 'delete'],
    mutationFn: (id: string) => announcementRepository.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [ANNOUNCEMENT_KEYS_NAME.LIST]
      });
      void queryClient.invalidateQueries({
        queryKey: [ANNOUNCEMENT_KEYS_NAME.DASHBOARD_SUMMARY]
      });
    }
  });
};

export const useAddAnnouncementComment = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['announcements', 'add-comment', id],
    mutationFn: (body: string) => announcementRepository.addComment(id, body),
    showToast: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: announcementQueryKeyMap.comments(id)
      });
      void queryClient.invalidateQueries({
        queryKey: announcementQueryKeyMap.detail(id)
      });
      void queryClient.invalidateQueries({
        queryKey: [ANNOUNCEMENT_KEYS_NAME.LIST]
      });
    }
  });
};

export const useReactToAnnouncement = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['announcements', 'react'],
    mutationFn: ({
      id,
      emoji
    }: {
      id: string;
      emoji: AnnouncementReactionEmoji;
    }) => announcementRepository.react(id, emoji),
    showToast: false,
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: announcementQueryKeyMap.myList()
      });
      void queryClient.invalidateQueries({
        queryKey: [ANNOUNCEMENT_KEYS_NAME.DASHBOARD_SUMMARY]
      });
      void queryClient.invalidateQueries({
        queryKey: announcementQueryKeyMap.engagement(variables.id)
      });
    }
  });
};

export const useRemoveAnnouncementReaction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['announcements', 'remove-reaction'],
    mutationFn: (id: string) => announcementRepository.removeReaction(id),
    showToast: false,
    onSuccess: (_data, id) => {
      void queryClient.invalidateQueries({
        queryKey: announcementQueryKeyMap.myList()
      });
      void queryClient.invalidateQueries({
        queryKey: [ANNOUNCEMENT_KEYS_NAME.DASHBOARD_SUMMARY]
      });
      void queryClient.invalidateQueries({
        queryKey: announcementQueryKeyMap.engagement(id)
      });
    }
  });
};

/** Fire-and-forget read receipt — first-open-wins server side, safe to call idempotently. */
export const useMarkAnnouncementOpened = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['announcements', 'mark-opened'],
    mutationFn: (id: string) => announcementRepository.markOpened(id),
    showToast: false,
    onSuccess: (_data, id) => {
      void queryClient.invalidateQueries({
        queryKey: announcementQueryKeyMap.myList()
      });
      void queryClient.invalidateQueries({
        queryKey: [ANNOUNCEMENT_KEYS_NAME.DASHBOARD_SUMMARY]
      });
      void queryClient.invalidateQueries({
        queryKey: announcementQueryKeyMap.engagement(id)
      });
    }
  });
};
