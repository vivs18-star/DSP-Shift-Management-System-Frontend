import { supportTicketsQueryKeyMap } from '@api/common/supportTickets.queryKey';
import { useMutation, useQuery } from '@api/index';
import { supportTicketsRepository } from '@api/repositories/supportTickets';
import { useQueryClient } from '@tanstack/react-query';

import type {
  AssignSupportTicketPayload,
  CreateSupportTicketPayload,
  ListSupportTicketsParams,
  SupportTicketAssignee,
  SupportTicketDetail,
  SupportTicketHelpChatTranscript,
  SupportTicketListResponse,
  UpdateSupportTicketPayload
} from '@api/types/supportTickets.dto';
import type { AxiosError } from 'axios';

const invalidateSupportTickets = (
  queryClient: ReturnType<typeof useQueryClient>,
  id?: string
) => {
  void queryClient.invalidateQueries({ queryKey: ['support-tickets'] });
  // Live Support Help Chat reads the same ticket thread — refresh open sessions.
  void queryClient.invalidateQueries({ queryKey: ['help-chat-session'] });
  if (id) {
    void queryClient.invalidateQueries({
      queryKey: supportTicketsQueryKeyMap.detail(id)
    });
  }
};

export const useSupportTicketsList = (params: ListSupportTicketsParams) =>
  useQuery<SupportTicketListResponse, AxiosError>({
    queryKey: supportTicketsQueryKeyMap.list(params),
    queryFn: () => supportTicketsRepository.list(params),
    staleTime: 10_000
  });

export const useSupportTicketDetail = (
  id: string | undefined,
  enabled = true,
  options?: { refetchInterval?: number | false }
) =>
  useQuery<SupportTicketDetail, AxiosError>({
    queryKey: supportTicketsQueryKeyMap.detail(id ?? ''),
    queryFn: () => supportTicketsRepository.getById(id!),
    enabled: Boolean(id) && enabled,
    staleTime: options?.refetchInterval ? 0 : 10_000,
    refetchInterval: options?.refetchInterval
  });

export const useSupportTicketHelpChat = (
  id: string | undefined,
  enabled = true
) =>
  useQuery<SupportTicketHelpChatTranscript, AxiosError>({
    queryKey: supportTicketsQueryKeyMap.helpChat(id ?? ''),
    queryFn: () => supportTicketsRepository.getHelpChatTranscript(id!),
    enabled: Boolean(id) && enabled,
    staleTime: 30_000
  });

export const useSupportTicketAssignees = (enabled = true) =>
  useQuery<SupportTicketAssignee[], AxiosError>({
    queryKey: supportTicketsQueryKeyMap.assignees(),
    queryFn: () => supportTicketsRepository.getAssignees(),
    enabled,
    staleTime: 60_000
  });

export const useSupportTicketRequesters = (enabled = true) =>
  useQuery<SupportTicketAssignee[], AxiosError>({
    queryKey: supportTicketsQueryKeyMap.requesters(),
    queryFn: () => supportTicketsRepository.getRequesters(),
    enabled,
    staleTime: 60_000
  });

export const useCreateSupportTicket = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateSupportTicketPayload) =>
      supportTicketsRepository.create(payload),
    onSuccess: () => invalidateSupportTickets(queryClient),
    showToast: false
  });
};

export const useUpdateSupportTicket = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload
    }: {
      id: string;
      payload: UpdateSupportTicketPayload;
    }) => supportTicketsRepository.update(id, payload),
    onSuccess: (_data, variables) =>
      invalidateSupportTickets(queryClient, variables.id),
    showToast: false
  });
};

export const useAssignSupportTicket = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload
    }: {
      id: string;
      payload: AssignSupportTicketPayload;
    }) => supportTicketsRepository.assign(id, payload),
    onSuccess: (_data, variables) =>
      invalidateSupportTickets(queryClient, variables.id),
    showToast: false
  });
};

export const useClaimSupportTicket = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => supportTicketsRepository.claim(id),
    onSuccess: (_data, id) => invalidateSupportTickets(queryClient, id),
    showToast: false
  });
};

export const useAddSupportTicketMessage = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: string }) =>
      supportTicketsRepository.addMessage(id, body),
    onSuccess: (_data, variables) =>
      invalidateSupportTickets(queryClient, variables.id),
    showToast: false
  });
};

export const useAddSupportTicketInternalNote = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: string }) =>
      supportTicketsRepository.addInternalNote(id, body),
    onSuccess: (_data, variables) =>
      invalidateSupportTickets(queryClient, variables.id),
    showToast: false
  });
};

export const useUploadSupportTicketAttachments = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      files,
      messageId,
      internalNoteId
    }: {
      id: string;
      files: File[];
      messageId?: string;
      internalNoteId?: string;
    }) =>
      supportTicketsRepository.uploadAttachments(id, files, {
        messageId,
        internalNoteId
      }),
    onSuccess: (_data, variables) =>
      invalidateSupportTickets(queryClient, variables.id),
    showToast: false
  });
};

export const useRemoveSupportTicketAttachment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, attachmentId }: { id: string; attachmentId: string }) =>
      supportTicketsRepository.removeAttachment(id, attachmentId),
    onSuccess: (_data, variables) =>
      invalidateSupportTickets(queryClient, variables.id),
    showToast: false
  });
};
