import {
  createContext,
  PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from 'react';

import {
  useEndHelpChatSession,
  useHelpChatSession,
  useHelpChatSessions,
  useHelpChatStatus,
  useRequestHelpChatLiveSupport,
  useResumeHelpChatSession,
  useSendHelpChatMessage,
  useStartHelpChatSession
} from '@api/helpChat';
import { supportTicketsRepository } from '@api/repositories/supportTickets';
import { isGuestAppPath } from '@api/sessionLoginPath';
import { tokenStorage } from '@api/tokenStorage';
import { isApiCanceledError } from '@api/utils/apiErrors';
import { jwtUtils } from '@api/utils/jwtUtils';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import { useQueryClient } from '@tanstack/react-query';

import type {
  HelpChatLiveMessageDTO,
  HelpChatMessageDTO,
  HelpChatSessionListItemDTO,
  HelpChatSupportTicketDTO
} from '@api/types/helpChat.dto';

export type HelpChatDrawerView = 'chat' | 'history';

type HelpChatContextValue = {
  enabled: boolean;
  isStatusLoading: boolean;
  isReady: boolean;
  isInitializing: boolean;
  messages: HelpChatMessageDTO[];
  liveMessages: HelpChatLiveMessageDTO[];
  starterPrompts: string[];
  isSending: boolean;
  isDrawerOpen: boolean;
  humanHandoffActive: boolean;
  supportTicket: HelpChatSupportTicketDTO | null;
  hasLiveSupportQueued: boolean;
  drawerView: HelpChatDrawerView;
  historySessions: HelpChatSessionListItemDTO[];
  isHistoryLoading: boolean;
  isResumingSession: boolean;
  activeSessionId: string | null;
  openDrawer: () => void;
  closeDrawer: () => void;
  sendMessage: (message: string, files?: File[]) => Promise<void>;
  requestLiveSupport: (message?: string, files?: File[]) => Promise<void>;
  openHistory: () => void;
  closeHistory: () => void;
  openHistorySession: (sessionId: string) => Promise<void>;
  startNewChat: () => Promise<void>;
  /** Ends the live server session — not called when merely closing the drawer. */
  endChat: () => Promise<void>;
};

const HelpChatContext = createContext<HelpChatContextValue | null>(null);

/** Sessions report the ticket as a full object or a bare id, depending on endpoint. */
function resolveSessionSupportTicket(session: {
  supportTicket?: HelpChatSupportTicketDTO | null;
  supportTicketId?: string | null;
}): HelpChatSupportTicketDTO | null {
  if (session.supportTicket) {
    return session.supportTicket;
  }
  if (session.supportTicketId) {
    return { localId: session.supportTicketId, ticketNumber: '' };
  }
  return null;
}

function getLoginKeyFromToken(token?: string | null): string | null {
  if (!token) {
    return null;
  }

  const payload = jwtUtils.decodeToken(token);
  return typeof payload?.login_key === 'string' && payload.login_key.trim()
    ? payload.login_key.trim()
    : null;
}

export const HelpChatProvider = ({ children }: PropsWithChildren) => {
  const authUser = useAppSelector(currentUser);
  const queryClient = useQueryClient();
  const loginKey = getLoginKeyFromToken(authUser?.token ?? null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [starterPrompts, setStarterPrompts] = useState<string[]>([]);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [localMessages, setLocalMessages] = useState<HelpChatMessageDTO[]>([]);
  const [liveMessages, setLiveMessages] = useState<HelpChatLiveMessageDTO[]>(
    []
  );
  const [humanHandoffActive, setHumanHandoffActive] = useState(false);
  const [supportTicket, setSupportTicket] =
    useState<HelpChatSupportTicketDTO | null>(null);
  const [drawerView, setDrawerView] = useState<HelpChatDrawerView>('chat');
  const [isStartingSession, setIsStartingSession] = useState(false);

  const onGuestSurface =
    typeof window !== 'undefined' && isGuestAppPath(window.location.pathname);
  const isAuthenticated = Boolean(authUser?.token);

  const { data: status, isLoading: isStatusLoading } = useHelpChatStatus(
    isAuthenticated && !onGuestSurface
  );
  const { mutateAsync: startSession } = useStartHelpChatSession();
  const { mutateAsync: sendHelpChatMessage, isPending: isSendingMessage } =
    useSendHelpChatMessage();
  const { mutateAsync: requestLiveSupportApi, isPending: isRequestingLive } =
    useRequestHelpChatLiveSupport();
  const { mutateAsync: endSession } = useEndHelpChatSession();
  const { mutateAsync: resumeSessionApi, isPending: isResumingSession } =
    useResumeHelpChatSession();
  const isLiveMode = humanHandoffActive;
  const { data: sessionData } = useHelpChatSession(
    sessionId ?? undefined,
    Boolean(sessionId && authUser?.token && !onGuestSurface),
    {
      refetchInterval:
        isDrawerOpen && isLiveMode && drawerView === 'chat' ? 4_000 : false
    }
  );

  const { data: historySessionsData, isLoading: isHistoryLoading } =
    useHelpChatSessions(
      Boolean(
        isDrawerOpen &&
        drawerView === 'history' &&
        isAuthenticated &&
        !onGuestSurface &&
        status?.enabled !== false
      )
    );

  const enabled = !onGuestSurface && status?.enabled !== false;
  const isSending =
    isSendingMessage ||
    isRequestingLive ||
    isResumingSession ||
    isStartingSession;

  const invalidateSessionList = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['help-chat-sessions'] });
  }, [queryClient]);

  const clearSessionLocalState = useCallback(() => {
    setSessionId(null);
    setStarterPrompts([]);
    setLocalMessages([]);
    setLiveMessages([]);
    setHumanHandoffActive(false);
    setSupportTicket(null);
  }, []);

  const resetLocalState = useCallback(() => {
    clearSessionLocalState();
    setIsDrawerOpen(false);
    setDrawerView('chat');
  }, [clearSessionLocalState]);

  useEffect(() => {
    resetLocalState();
  }, [loginKey, resetLocalState]);

  /** Create a server session only when the user actually chats (not on app load). */
  const ensureSession = useCallback(async (): Promise<string | null> => {
    if (sessionId) return sessionId;
    if (!enabled || !isAuthenticated || !loginKey) return null;

    setIsStartingSession(true);
    try {
      const accessToken = await tokenStorage.getAccessToken();
      if (!accessToken) return null;

      const session = await startSession();
      setSessionId(session.sessionId);
      setStarterPrompts(session.starterPrompts ?? []);
      setHumanHandoffActive(Boolean(session.humanHandoffActive));
      setSupportTicket(resolveSessionSupportTicket(session));
      invalidateSessionList();
      return session.sessionId;
    } catch (error) {
      if (!isApiCanceledError(error)) {
        console.error('[HelpChat] Failed to start session', error);
      }
      return null;
    } finally {
      setIsStartingSession(false);
    }
  }, [
    enabled,
    invalidateSessionList,
    isAuthenticated,
    loginKey,
    sessionId,
    startSession
  ]);

  useEffect(() => {
    if (!sessionData || drawerView !== 'chat') {
      return;
    }

    if (sessionData.messages) {
      setLocalMessages(sessionData.messages);
    }
    if (typeof sessionData.humanHandoffActive === 'boolean') {
      setHumanHandoffActive(sessionData.humanHandoffActive);
    }
    if (sessionData.supportTicket) {
      setSupportTicket(sessionData.supportTicket);
    }
    if (sessionData.liveMessages) {
      setLiveMessages(sessionData.liveMessages);
    }
  }, [sessionData, drawerView]);

  const applyLiveHandoff = useCallback(
    (payload: {
      humanHandoffActive?: boolean;
      supportTicketId?: string | null;
      supportTicket?: HelpChatSupportTicketDTO | null;
      liveMessages?: HelpChatLiveMessageDTO[];
      messages?: HelpChatMessageDTO[];
    }) => {
      if (typeof payload.humanHandoffActive === 'boolean') {
        setHumanHandoffActive(payload.humanHandoffActive);
      }
      if (payload.supportTicket) {
        setSupportTicket(payload.supportTicket);
      } else if (payload.supportTicketId) {
        setSupportTicket((prev) =>
          prev?.localId === payload.supportTicketId
            ? prev
            : {
                localId: payload.supportTicketId!,
                ticketNumber: prev?.ticketNumber ?? ''
              }
        );
      }
      if (payload.liveMessages) {
        setLiveMessages(payload.liveMessages);
      }
      if (payload.messages) {
        setLocalMessages(payload.messages);
      }
      void queryClient.invalidateQueries({ queryKey: ['support-tickets'] });
      invalidateSessionList();
    },
    [invalidateSessionList, queryClient]
  );

  const uploadTicketAttachments = useCallback(
    async (ticketId: string, files: File[]) => {
      if (!ticketId || files.length === 0) {
        return;
      }

      await supportTicketsRepository.uploadAttachments(ticketId, files);
      void queryClient.invalidateQueries({
        queryKey: ['support-tickets', 'detail', ticketId]
      });
      void queryClient.invalidateQueries({ queryKey: ['support-tickets'] });
    },
    [queryClient]
  );

  const requestLiveSupport = useCallback(
    async (message?: string, files: File[] = []) => {
      if (
        !loginKey ||
        isSending ||
        humanHandoffActive ||
        drawerView !== 'chat'
      ) {
        return;
      }

      const activeSessionId = await ensureSession();
      if (!activeSessionId) return;

      const trimmed = message?.trim();
      const result = await requestLiveSupportApi({
        sessionId: activeSessionId,
        message: trimmed || undefined
      });
      applyLiveHandoff({
        humanHandoffActive: result.humanHandoffActive,
        supportTicketId: result.supportTicketId,
        supportTicket: result.supportTicket,
        liveMessages: result.liveMessages,
        messages: result.messages
      });

      const ticketId = result.supportTicket?.localId ?? result.supportTicketId;
      if (ticketId) {
        await uploadTicketAttachments(ticketId, files);
      }
    },
    [
      applyLiveHandoff,
      drawerView,
      ensureSession,
      isSending,
      loginKey,
      humanHandoffActive,
      requestLiveSupportApi,
      uploadTicketAttachments
    ]
  );

  const sendMessage = useCallback(
    async (message: string, files: File[] = []) => {
      const trimmed = message.trim();
      const hasFiles = files.length > 0;
      if (
        (!trimmed && !hasFiles) ||
        !loginKey ||
        isSending ||
        drawerView !== 'chat'
      ) {
        return;
      }

      const activeSessionId = await ensureSession();
      if (!activeSessionId) return;

      if (humanHandoffActive) {
        if (trimmed) {
          const result = await sendHelpChatMessage({
            sessionId: activeSessionId,
            message: trimmed
          });
          if (result.liveMessage) {
            setLiveMessages((prev) => {
              if (prev.some((item) => item.id === result.liveMessage!.id)) {
                return prev;
              }
              return [...prev, result.liveMessage!];
            });
          }
          void queryClient.invalidateQueries({
            queryKey: ['help-chat-session', activeSessionId]
          });
          void queryClient.invalidateQueries({ queryKey: ['support-tickets'] });
          if (supportTicket?.localId) {
            void queryClient.invalidateQueries({
              queryKey: ['support-tickets', 'detail', supportTicket.localId]
            });
          }
          invalidateSessionList();
        }

        if (hasFiles) {
          if (!supportTicket?.localId) {
            throw new Error(
              'Help chat is in live mode but has no linked support ticket for attachments.'
            );
          }
          await uploadTicketAttachments(supportTicket.localId, files);
        }
        return;
      }

      if (hasFiles) {
        await requestLiveSupport(trimmed || undefined, files);
        return;
      }

      const optimisticUserMessage: HelpChatMessageDTO = {
        id: `temp-user-${Date.now()}`,
        role: 'USER',
        content: trimmed,
        createdAt: new Date().toISOString()
      };
      setLocalMessages((prev) => [...prev, optimisticUserMessage]);

      try {
        const result = await sendHelpChatMessage({
          sessionId: activeSessionId,
          message: trimmed
        });
        setLocalMessages((prev) => {
          const withoutOptimistic = prev.filter(
            (item) => item.id !== optimisticUserMessage.id
          );
          const next = [...withoutOptimistic];
          if (result.userMessage) {
            next.push(result.userMessage);
          }
          if (result.assistantMessage) {
            next.push(result.assistantMessage);
          }
          return next;
        });
        invalidateSessionList();

        if (
          result.humanHandoffActive ||
          result.assistantMessage?.supportTicket
        ) {
          applyLiveHandoff({
            humanHandoffActive: true,
            supportTicketId: result.supportTicketId,
            supportTicket: result.assistantMessage?.supportTicket ?? null
          });
          void queryClient.invalidateQueries({
            queryKey: ['help-chat-session', activeSessionId]
          });
        }
      } catch (error) {
        setLocalMessages((prev) =>
          prev.filter((item) => item.id !== optimisticUserMessage.id)
        );
        throw error;
      }
    },
    [
      applyLiveHandoff,
      drawerView,
      ensureSession,
      invalidateSessionList,
      isSending,
      loginKey,
      humanHandoffActive,
      queryClient,
      requestLiveSupport,
      sendHelpChatMessage,
      supportTicket?.localId,
      uploadTicketAttachments
    ]
  );

  const openDrawer = useCallback(() => {
    setIsDrawerOpen(true);
    setDrawerView('chat');
  }, []);

  /** Hide the drawer only — keep the live session so reopen continues the chat. */
  const closeDrawer = useCallback(() => {
    setIsDrawerOpen(false);
    setDrawerView('chat');
  }, []);

  const endChat = useCallback(async () => {
    try {
      if (sessionId) {
        await endSession();
      }
    } catch (error) {
      if (!isApiCanceledError(error)) {
        console.error('[HelpChat] Failed to end session', error);
      }
    } finally {
      clearSessionLocalState();
      setDrawerView('chat');
      invalidateSessionList();
    }
  }, [clearSessionLocalState, endSession, invalidateSessionList, sessionId]);

  const openHistory = useCallback(() => {
    setDrawerView('history');
  }, []);

  const closeHistory = useCallback(() => {
    setDrawerView('chat');
  }, []);

  const openHistorySession = useCallback(
    async (selectedSessionId: string) => {
      if (selectedSessionId === sessionId) {
        closeHistory();
        return;
      }

      try {
        const result = await resumeSessionApi(selectedSessionId);
        setSessionId(result.sessionId);
        setLocalMessages(result.messages ?? []);
        setLiveMessages(result.liveMessages ?? []);
        setHumanHandoffActive(Boolean(result.humanHandoffActive));
        setSupportTicket(resolveSessionSupportTicket(result));
        setStarterPrompts(result.starterPrompts ?? []);
        setDrawerView('chat');
        invalidateSessionList();
        void queryClient.invalidateQueries({
          queryKey: ['help-chat-session', result.sessionId]
        });
      } catch (error) {
        if (!isApiCanceledError(error)) {
          console.error('[HelpChat] Failed to resume session', error);
        }
      }
    },
    [
      closeHistory,
      invalidateSessionList,
      queryClient,
      resumeSessionApi,
      sessionId
    ]
  );

  const startNewChat = useCallback(async () => {
    await endChat();
    setDrawerView('chat');
  }, [endChat]);

  const value = useMemo<HelpChatContextValue>(
    () => ({
      enabled,
      isStatusLoading,
      // Ready to compose before a session exists — session starts on first send.
      isReady:
        enabled &&
        isAuthenticated &&
        !isStatusLoading &&
        Boolean(loginKey) &&
        !isResumingSession &&
        !isStartingSession,
      isInitializing:
        enabled &&
        isAuthenticated &&
        (isStatusLoading ||
          !loginKey ||
          isResumingSession ||
          isStartingSession),
      messages: localMessages,
      liveMessages,
      starterPrompts,
      isSending,
      isDrawerOpen,
      humanHandoffActive,
      supportTicket,
      hasLiveSupportQueued: humanHandoffActive,
      drawerView,
      historySessions: historySessionsData ?? [],
      isHistoryLoading,
      isResumingSession,
      activeSessionId: sessionId,
      openDrawer,
      closeDrawer,
      sendMessage,
      requestLiveSupport,
      openHistory,
      closeHistory,
      openHistorySession,
      startNewChat,
      endChat
    }),
    [
      closeDrawer,
      closeHistory,
      drawerView,
      enabled,
      endChat,
      historySessionsData,
      humanHandoffActive,
      isAuthenticated,
      isDrawerOpen,
      isHistoryLoading,
      isResumingSession,
      isSending,
      isStartingSession,
      isStatusLoading,
      liveMessages,
      localMessages,
      loginKey,
      openDrawer,
      openHistory,
      openHistorySession,
      requestLiveSupport,
      sendMessage,
      sessionId,
      starterPrompts,
      startNewChat,
      supportTicket
    ]
  );

  return (
    <HelpChatContext.Provider value={value}>
      {children}
    </HelpChatContext.Provider>
  );
};

export const useHelpChat = () => {
  const context = useContext(HelpChatContext);
  if (!context) {
    throw new Error('useHelpChat must be used within HelpChatProvider');
  }
  return context;
};
