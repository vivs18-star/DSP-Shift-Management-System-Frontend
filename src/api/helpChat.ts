import { useMutation, useQuery } from '@api/index';
import { helpChatRepository } from '@api/repositories/helpChat';
import {
  HelpChatLiveSupportResponse,
  HelpChatSendMessageResponse,
  HelpChatSessionDTO,
  HelpChatSessionListItemDTO
} from '@api/types/helpChat.dto';

export const useHelpChatStatus = (enabled = true) => {
  return useQuery({
    queryKey: ['help-chat-status'],
    queryFn: async () => helpChatRepository.getStatus(),
    enabled,
    staleTime: 60_000,
    retry: 1,
    showToast: false
  });
};

export const useStartHelpChatSession = () => {
  return useMutation({
    mutationKey: ['help-chat-start-session'],
    mutationFn: async () => {
      const response = await helpChatRepository.createSession();
      return response.data as HelpChatSessionDTO;
    },
    showToast: false
  });
};

export const useHelpChatSessions = (enabled = true) => {
  return useQuery({
    queryKey: ['help-chat-sessions'],
    queryFn: async () => helpChatRepository.listSessions(),
    enabled,
    staleTime: 15_000,
    showToast: false
  });
};

export const useResumeHelpChatSession = () => {
  return useMutation({
    mutationKey: ['help-chat-resume-session'],
    mutationFn: async (sessionId: string) => {
      const response = await helpChatRepository.resumeSession(sessionId);
      return response.data as HelpChatSessionDTO & { resumed?: boolean };
    },
    showToast: false
  });
};

export const useHelpChatSession = (
  sessionId?: string,
  enabled = true,
  options?: { refetchInterval?: number | false }
) => {
  return useQuery({
    queryKey: ['help-chat-session', sessionId ?? 'none'],
    queryFn: async () => helpChatRepository.getSession(sessionId as string),
    enabled: enabled && Boolean(sessionId),
    staleTime: 0,
    refetchInterval: options?.refetchInterval,
    showToast: false
  });
};

export type { HelpChatSessionListItemDTO };

export const useSendHelpChatMessage = () => {
  return useMutation({
    mutationKey: ['help-chat-send-message'],
    mutationFn: async (payload: {
      sessionId: string;
      message: string;
      confirm?: boolean;
      escalate?: boolean;
    }) => {
      const response = await helpChatRepository.sendMessage(payload.sessionId, {
        message: payload.message,
        confirm: payload.confirm,
        escalate: payload.escalate
      });
      return response.data as HelpChatSendMessageResponse;
    },
    showToast: false
  });
};

export const useRequestHelpChatLiveSupport = () => {
  return useMutation({
    mutationKey: ['help-chat-live-support'],
    mutationFn: async (payload: { sessionId: string; message?: string }) => {
      const response = await helpChatRepository.requestLiveSupport(
        payload.sessionId,
        { message: payload.message }
      );
      return response.data as HelpChatLiveSupportResponse;
    },
    showToast: false
  });
};

export const useEndHelpChatSession = () => {
  return useMutation({
    mutationKey: ['help-chat-end-session'],
    mutationFn: async () => {
      const response = await helpChatRepository.endSession();
      return response.data;
    },
    showToast: false
  });
};
