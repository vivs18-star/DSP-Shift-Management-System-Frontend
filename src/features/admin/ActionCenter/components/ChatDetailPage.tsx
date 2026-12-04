import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
  useMemo
} from 'react';

import { LIMIT_COUNT } from '@constant/index';
import DspChatAvatar from '@features/Caregiver/Messages/components/DspChatAvatar';
import { dspMessagesTokens } from '@features/Caregiver/Messages/utils/dspMessagesTokens';
import { getFilePaths } from '@helper/filePath';
import { showToast } from '@helper/index';
import ConfirmationModal from '@lib/Common/ConfirmationModal';
import DeleteModal from '@lib/Common/DeleteModal';
import { DspMessageThreadSkeleton, Skeleton } from '@lib/Common/Skeleton';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import { useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';

import {
  ChatThreadResponse,
  SendMessageDto,
  GetThreadMessagesParams,
  chatApi,
  CHAT_MESSAGE_SOCKET_EVENT,
  threadMessageFromApiItem,
  type ChatMessageApiItem,
  type ChatThreadTagItem,
  type ThreadMessage
} from '@/api/chat';
import {
  getIntlLocale,
  normalizePreferredLanguage
} from '@/constants/preferredLanguage';
import {
  formatDate,
  formatDateISO,
  formatDateTime12Hour,
  formatTime12Hour,
  isToday
} from '@/helper/dateUtils';
import { useSocketListener } from '@/hooks/socket';
import Button from '@/lib/Common/Button';
import Icon from '@/lib/Common/Icon';

import { useSubchatThreads } from '../hooks/useSubchatThreads';
import {
  CHAT_ATTACHMENT_ACCEPT_ATTR,
  parseChatSendErrorMessage,
  validateChatAttachmentFile
} from '../utils/chatAttachmentRules';
import {
  chatInteractiveSurfaceClassName,
  chatSubchatTagActionButtonClassName,
  chatSubchatTagActionIconClassName
} from '../utils/chatModalStyles';
import {
  directParticipantName,
  directParticipantRole,
  getChatListAvatarNames,
  isRoomThread
} from '../utils/chatParticipants';
import { directThreadTabLabel } from '../utils/chatPeerInbox';
import { markThreadReadInBackground } from '../utils/myChatsCache';
import { subchatTitleFromFirstMessage } from '../utils/subchatTitle';

import ChatParticipantsModal from './ChatParticipantsModal';
import { ChatHeaderTagKindPills } from './ChatPeerConversationTabs';
import ChatSubchatAssignTagsModal from './ChatSubchatAssignTagsModal';

interface ChatDetailPageProps {
  isOpen: boolean;
  onClose: () => void;
  chat: ChatThreadResponse | null;
  variant?: 'default' | 'dsp';
  embedded?: boolean;
  showBackButton?: boolean;
  listFilter?: 'active' | 'archived';
  canDeleteThread?: boolean;
  canManageParticipants?: boolean;
  /** When set, shows a delete-thread control and calls this after a successful delete. */
  onThreadDeleted?: () => void;
  onThreadArchived?: () => void;
  onThreadRestored?: () => void;
  onParticipantsChanged?: () => void;
  /** Full inbox list — used to resolve peer thread tabs without extra round-trips. */
  inboxThreads?: ChatThreadResponse[];
  /** Switch to another direct thread with the same peer (by thread id). */
  onSelectThread?: (threadId: string) => void;
  canCreatePeerThread?: boolean;
}

const formatTimestamp = (date: Date, locale: string) => {
  void locale;
  return formatDateTime12Hour(date.toISOString());
};

const formatBubbleTime = (iso: string | undefined, locale: string) => {
  void locale;
  if (!iso) return '';
  return formatTime12Hour(iso);
};

const formatDateSeparator = (
  iso: string,
  locale: string,
  todayLabel: string
) => {
  void locale;
  if (isToday(iso)) return todayLabel;
  return formatDate(iso);
};

const getDateSeparatorLabel = (
  messages: UiMessage[],
  index: number,
  locale: string,
  todayLabel: string
) => {
  const current = messages[index];
  if (!current.sentAtIso) return null;
  const currentDay = formatDateISO(current.sentAtIso);
  const previous = messages[index - 1];
  if (
    !previous?.sentAtIso ||
    formatDateISO(previous.sentAtIso) !== currentDay
  ) {
    return formatDateSeparator(current.sentAtIso, locale, todayLabel);
  }
  return null;
};

const splitDisplayName = (full: string) => {
  const parts = full.trim().split(/\s+/);
  return {
    firstName: parts[0] ?? '',
    lastName: parts.slice(1).join(' ')
  };
};

type UiMessage = {
  id: string;
  text: string;
  senderId: string;
  timestamp: string;
  sentAtIso?: string;
  senderName?: string;
  senderRole?: string;
  wasTranslated?: boolean;
  originalBody?: string;
  attachment?: {
    id: string;
    filename: string;
    originalName: string;
    url: string;
    mimeType?: string;
  };
};

function resolveAttachmentSrc(url: string): string {
  if (!url) return url;
  if (
    url.startsWith('blob:') ||
    url.startsWith('http://') ||
    url.startsWith('https://')
  ) {
    return url;
  }
  const resolved = getFilePaths(url);
  return Array.isArray(resolved) ? (resolved[0] ?? '') : resolved;
}

function isChatImageAttachment(
  filename: string | undefined,
  mimeType?: string
): boolean {
  if (mimeType?.startsWith('image/')) return true;
  return !!filename?.match(/\.(jpg|jpeg|png|gif|webp)$/i);
}

function uiMessageFromThreadMessage(
  tm: ThreadMessage,
  labels: { locale: string; unknownUser: string; user: string }
): UiMessage {
  const hasAttachment = !!tm.attachment;
  let text = tm.text;
  if (hasAttachment) {
    const t = text.trim();
    if (t === '📎 Attachment' || t === 'Attachment') {
      text = '';
    }
  }
  return {
    id: tm.id,
    text,
    senderId: tm.senderId,
    timestamp: formatTimestamp(new Date(tm.timestamp), labels.locale),
    sentAtIso: tm.timestamp,
    senderName: tm.senderName || labels.unknownUser,
    senderRole: tm.senderRole || labels.user,
    ...(tm.wasTranslated && {
      wasTranslated: true,
      ...(tm.originalBody && { originalBody: tm.originalBody })
    }),
    ...(tm.attachment && {
      attachment: {
        id: tm.attachment.id,
        filename: tm.attachment.filename,
        originalName: tm.attachment.originalName,
        url: tm.attachment.url,
        mimeType: tm.attachment.mimeType
      }
    })
  };
}

function appendMessageIfNew(prev: UiMessage[], row: UiMessage): UiMessage[] {
  if (prev.some((m) => m.id === row.id)) return prev;
  return [...prev, row];
}

/** API route label for thread messages (shown in loading UI on this page only). */
function threadMessagesApiLabel(threadId: string): string {
  return `GET /chat/threads/${threadId}/messages`;
}

const ChatDetailPage: React.FC<ChatDetailPageProps> = ({
  isOpen,
  onClose,
  chat,
  variant = 'default',
  embedded = false,
  showBackButton = true,
  listFilter = 'active',
  canDeleteThread = false,
  canManageParticipants = false,
  onThreadDeleted,
  onThreadArchived,
  onThreadRestored,
  onParticipantsChanged,
  inboxThreads = [],
  onSelectThread
}) => {
  const { t, i18n } = useTranslation(['actionCenter', 'common']);
  const intlLocale = getIntlLocale(
    normalizePreferredLanguage(i18n.resolvedLanguage ?? i18n.language)
  );
  const todayLabel = t('dateRangeShortcuts.today', { ns: 'common' });
  const messageLabels = useMemo(
    () => ({
      locale: intlLocale,
      unknownUser: t('chat.unknownUser'),
      user: t('messageCard.user')
    }),
    [intlLocale, t]
  );
  const isDspVariant = variant === 'dsp';
  const queryClient = useQueryClient();
  const authUser = useAppSelector(currentUser);
  const [message, setMessage] = useState('');
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isLoadingMoreMessages, setIsLoadingMoreMessages] = useState(false);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMoreMessages, setHasMoreMessages] = useState(true);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [removeAttachmentModalOpen, setRemoveAttachmentModalOpen] =
    useState(false);
  const [messageToDelete, setMessageToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteThreadModalOpen, setDeleteThreadModalOpen] = useState(false);
  const [archiveThreadModalOpen, setArchiveThreadModalOpen] = useState(false);
  const [restoreThreadModalOpen, setRestoreThreadModalOpen] = useState(false);
  const [isDeletingThread, setIsDeletingThread] = useState(false);
  const [isArchivingThread, setIsArchivingThread] = useState(false);
  const [isParticipantsModalOpen, setIsParticipantsModalOpen] = useState(false);
  const [showInitialLoadSlowHint, setShowInitialLoadSlowHint] = useState(false);
  const [showOlderPageSlowHint, setShowOlderPageSlowHint] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  /** Scroll the messages container to the very bottom (direct DOM, always reliable). */
  const scrollToBottom = useCallback(() => {
    const el = messagesContainerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);
  const scrollTimeoutRef = useRef<number | null>(null);
  /** Blocks double-submit before React applies `isSending` (e.g. rapid Enter). */
  const sendInFlightRef = useRef(false);
  /**
   * Prevents handleScroll from triggering load-more before the initial
   * jump-to-bottom has painted (set to true inside the first rAF after load).
   */
  const initialScrollDoneRef = useRef(false);
  const activeThreadIdRef = useRef<string | undefined>(undefined);

  // ── Stable refs for values used inside scroll callbacks ──────────────────
  // Assigning here (not inside useEffect) keeps them current on every render.
  const chatIdRef = useRef<string | undefined>(undefined);
  chatIdRef.current = chat?.id;
  const chatSnapshotRef = useRef(chat);
  chatSnapshotRef.current = chat;
  const currentPageRef = useRef(1);
  currentPageRef.current = currentPage;
  const hasMoreMessagesRef = useRef(hasMoreMessages);
  hasMoreMessagesRef.current = hasMoreMessages;
  const isLoadingRef = useRef(isLoadingMessages);
  isLoadingRef.current = isLoadingMessages;
  const isLoadingMoreRef = useRef(isLoadingMoreMessages);
  isLoadingMoreRef.current = isLoadingMoreMessages;
  activeThreadIdRef.current = isOpen && chat?.id ? chat.id : undefined;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const attachmentPreviewRevokeRef = useRef<(() => void) | null>(null);
  const [attachmentPreviewUrl, setAttachmentPreviewUrl] = useState<
    string | null
  >(null);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [subchatTagsModalOpen, setSubchatTagsModalOpen] = useState(false);
  const [tagsSavedVisible, setTagsSavedVisible] = useState(false);
  useEffect(() => {
    if (!tagsSavedVisible) return;
    const timer = window.setTimeout(() => setTagsSavedVisible(false), 4000);
    return () => window.clearTimeout(timer);
  }, [tagsSavedVisible]);
  const composerInputRef = useRef<HTMLTextAreaElement>(null);
  const pendingComposerFocusRef = useRef(false);

  const {
    threads: subchatSummaries,
    peerUserId,
    isGroup: isSubchatGroupContext
  } = useSubchatThreads(chat, authUser?.id, inboxThreads);

  useSocketListener<ChatMessageApiItem>(
    CHAT_MESSAGE_SOCKET_EVENT,
    useCallback(
      (payload) => {
        if (!payload?.threadId || !payload.id) return;
        if (payload.threadId !== activeThreadIdRef.current) return;

        const tm = threadMessageFromApiItem(payload);
        const row = uiMessageFromThreadMessage(tm, messageLabels);
        flushSync(() => {
          setMessages((prev) => appendMessageIfNew(prev, row));
        });
        scrollToBottom();

        // When someone else sends a message into the open thread, mark it read
        // immediately so the chat list does not flip back to "Unread".
        if (payload.senderId && payload.senderId !== authUser?.id) {
          markThreadReadInBackground(
            queryClient,
            payload.threadId,
            authUser?.id,
            {
              onError: (err) => {
                console.error(
                  'Failed to mark chat as read on incoming message:',
                  err
                );
              }
            }
          );
        }
      },
      [authUser?.id, messageLabels, queryClient, scrollToBottom]
    )
  );

  useEffect(() => {
    if (!pendingComposerFocusRef.current || !isOpen || !chat?.id) return;
    pendingComposerFocusRef.current = false;
    window.requestAnimationFrame(() => {
      composerInputRef.current?.focus();
    });
  }, [chat?.id, isOpen]);

  /**
   * Load the next page of older messages.
   * Reads all mutable values from refs so it is safe to call from debounced
   * scroll callbacks without stale-closure problems.
   */
  const loadMoreMessages = useCallback(async () => {
    if (
      !chatIdRef.current ||
      isLoadingMoreRef.current ||
      !hasMoreMessagesRef.current ||
      isLoadingRef.current
    ) {
      return;
    }

    // Update ref immediately so a second rapid call is rejected before the
    // state setter re-renders.
    isLoadingMoreRef.current = true;
    setIsLoadingMoreMessages(true);

    const nextPage = currentPageRef.current + 1;
    const threadId = chatIdRef.current;

    try {
      const response = await chatApi.getThreadMessages({
        threadId,
        page: nextPage,
        limit: LIMIT_COUNT.CHAT_MESSAGES
      });

      const newMessages = response.messages.map((message) =>
        uiMessageFromThreadMessage(message, messageLabels)
      );

      // Capture scroll geometry before React re-renders the list.
      const el = messagesContainerRef.current;
      const prevScrollHeight = el?.scrollHeight ?? 0;
      const prevScrollTop = el?.scrollTop ?? 0;

      setMessages((prev) => [...newMessages, ...prev]);

      const more = response.totalPages > nextPage;
      setCurrentPage(nextPage);
      currentPageRef.current = nextPage;
      setHasMoreMessages(more);
      hasMoreMessagesRef.current = more;

      // Restore the user's scroll position after the DOM has updated.
      requestAnimationFrame(() => {
        if (!el) return;
        el.scrollTop = prevScrollTop + (el.scrollHeight - prevScrollHeight);
      });
    } catch (error) {
      console.error('Failed to load more messages:', error);
    } finally {
      isLoadingMoreRef.current = false;
      setIsLoadingMoreMessages(false);
    }
  }, [messageLabels]);

  /** Debounced scroll handler. Reads from refs to avoid stale closures. */
  const handleScroll = useCallback(() => {
    if (
      !initialScrollDoneRef.current ||
      isLoadingMoreRef.current ||
      isLoadingRef.current
    )
      return;

    if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);

    scrollTimeoutRef.current = window.setTimeout(() => {
      const el = messagesContainerRef.current;
      if (!el) return;
      if (el.scrollTop <= 80 && hasMoreMessagesRef.current) {
        void loadMoreMessages();
      }
    }, 300);
  }, [loadMoreMessages]);

  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    };
  }, []);

  // Older pages are loaded ONLY when the user manually scrolls to the top
  // (handled by handleScroll below). There is no automatic upward fetch on
  // open — the initial batch (LIMIT_COUNT.CHAT_MESSAGES = 20) is large enough
  // to fill most viewports and the user controls further pagination.

  useEffect(() => {
    attachmentPreviewRevokeRef.current?.();
    attachmentPreviewRevokeRef.current = null;

    if (
      !attachedFile ||
      !isChatImageAttachment(attachedFile.name, attachedFile.type)
    ) {
      setAttachmentPreviewUrl(null);
      return;
    }

    const url = URL.createObjectURL(attachedFile);
    setAttachmentPreviewUrl(url);
    attachmentPreviewRevokeRef.current = () => URL.revokeObjectURL(url);

    return () => {
      attachmentPreviewRevokeRef.current?.();
      attachmentPreviewRevokeRef.current = null;
    };
  }, [attachedFile]);

  useEffect(() => {
    if (!isLoadingMessages) {
      setShowInitialLoadSlowHint(false);
      return;
    }
    const t = window.setTimeout(() => setShowInitialLoadSlowHint(true), 400);
    return () => window.clearTimeout(t);
  }, [isLoadingMessages]);

  useEffect(() => {
    if (!isLoadingMoreMessages) {
      setShowOlderPageSlowHint(false);
      return;
    }
    const t = window.setTimeout(() => setShowOlderPageSlowHint(true), 400);
    return () => window.clearTimeout(t);
  }, [isLoadingMoreMessages]);

  useEffect(() => {
    const threadId = chat?.id;
    if (!isOpen || !threadId) {
      setMessages([]);
      setIsLoadingMessages(false);
      return;
    }
    let cancelled = false;

    // Reset the guard so neither handleScroll nor the auto-fill effect triggers
    // load-more before the initial jump-to-bottom has happened.
    initialScrollDoneRef.current = false;

    setMessages([]);
    setIsLoadingMessages(true);

    const params: GetThreadMessagesParams = {
      threadId,
      page: 1,
      limit: LIMIT_COUNT.CHAT_MESSAGES
    };

    chatApi
      .getThreadMessages(params)
      .then((response) => {
        if (cancelled || threadId !== chatSnapshotRef.current?.id) return;

        const formattedMessages = response.messages.map((message) =>
          uiMessageFromThreadMessage(message, messageLabels)
        );

        // flushSync forces React to update the DOM synchronously right now.
        // isLoadingMessages must be cleared inside the same flush so the message
        // list (not the spinner) is in the DOM before scrollToBottom runs.
        flushSync(() => {
          setMessages(formattedMessages);
          setCurrentPage(1);
          setHasMoreMessages(response.totalPages > 1);
          setIsLoadingMessages(false);
        });

        scrollToBottom();
        initialScrollDoneRef.current = true;
      })
      .catch((error) => {
        console.error('Failed to load messages:', error);
        const latestChat = chatSnapshotRef.current;
        if (cancelled || threadId !== latestChat?.id) return;

        const lastSender = latestChat?.participants?.find(
          (p) => p.userId === latestChat.lastMessageSenderId
        );
        const senderName = lastSender?.user
          ? `${lastSender.user.firstName} ${lastSender.user.lastName}`.trim() ||
            lastSender.user.email ||
            messageLabels.unknownUser
          : messageLabels.unknownUser;
        const senderRole = lastSender?.user?.role?.name || messageLabels.user;

        const lastMessageTime =
          latestChat?.lastMessageAt ||
          latestChat?.updatedAt ||
          latestChat?.createdAt;
        flushSync(() => {
          setMessages([
            {
              id: 'fallback-preview',
              text: latestChat?.lastMessagePreview || latestChat?.message || '',
              senderId: latestChat?.lastMessageSenderId || 'other-user',
              timestamp: formatTimestamp(
                lastMessageTime ? new Date(lastMessageTime) : new Date(),
                messageLabels.locale
              ),
              senderName,
              senderRole
            }
          ]);
          setCurrentPage(1);
          setHasMoreMessages(false);
          setIsLoadingMessages(false);
        });
        scrollToBottom();
        initialScrollDoneRef.current = true;
      })
      .finally(() => {
        if (!cancelled && threadId === chatSnapshotRef.current?.id) {
          setIsLoadingMessages(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [chat?.id, isOpen, messageLabels, scrollToBottom]);

  useEffect(() => {
    setComposerError(null);
  }, [chat?.id]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (!file) return;

    const check = validateChatAttachmentFile(file);
    if (!check.ok) {
      setComposerError(check.message);
      return;
    }

    setComposerError(null);
    setAttachedFile(file);
  };

  const handleRemoveFile = () => {
    setAttachedFile(null);
    setComposerError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const requestRemoveAttachment = () => {
    setRemoveAttachmentModalOpen(true);
  };

  const confirmRemoveAttachment = () => {
    handleRemoveFile();
    setRemoveAttachmentModalOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSendMessage();
    }
  };

  const handleSendMessage = async () => {
    if (sendInFlightRef.current) {
      return;
    }
    if ((!message.trim() && !attachedFile) || !authUser?.id || !chat?.id) {
      return;
    }

    if (attachedFile) {
      const check = validateChatAttachmentFile(attachedFile);
      if (!check.ok) {
        setComposerError(check.message);
        return;
      }
    }

    sendInFlightRef.current = true;
    setIsSending(true);
    setComposerError(null);
    const wasFirstMessageInThread = messages.length === 0;
    const outgoingText = message.trim();

    try {
      const sendMessageDto: SendMessageDto = {
        threadId: chat.id,
        ...(outgoingText && { message: outgoingText })
      };

      const response = await chatApi.sendMessage(
        sendMessageDto,
        attachedFile || undefined
      );

      // Same message often arrives via `chat:message` socket — dedupe by id.
      const newMessage: UiMessage = {
        id: response.id,
        text:
          attachedFile &&
          (!response.text?.trim() ||
            response.text === '📎 Attachment' ||
            response.text === 'Attachment')
            ? ''
            : response.text,
        senderId: response.senderId,
        timestamp: formatTimestamp(
          new Date(response.timestamp),
          messageLabels.locale
        ),
        sentAtIso: response.timestamp,
        senderName:
          response.senderName ||
          `${authUser.firstName} ${authUser.lastName}`.trim() ||
          authUser.email ||
          'Me',
        senderRole:
          response.senderRole || authUser.role?.name || messageLabels.user,
        ...(response.wasTranslated && {
          wasTranslated: true,
          ...(response.originalBody && { originalBody: response.originalBody })
        }),
        ...(attachedFile &&
          !response.attachmentUrl && {
            attachment: {
              id: response.id,
              filename: attachedFile.name,
              originalName: attachedFile.name,
              url: URL.createObjectURL(attachedFile),
              mimeType: attachedFile.type
            }
          }),
        ...(response.attachmentUrl && {
          attachment: {
            id: response.attachmentId || response.id,
            filename:
              response.attachmentFilename ||
              response.attachmentUrl.split('/').pop() ||
              'attachment',
            originalName:
              response.attachmentOriginalName ||
              response.attachmentUrl.split('/').pop() ||
              'attachment',
            url: response.attachmentUrl,
            mimeType: undefined
          }
        })
      };

      flushSync(() => {
        setMessages((prev) => appendMessageIfNew(prev, newMessage));
      });
      scrollToBottom();
      setMessage('');
      setAttachedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      await queryClient.invalidateQueries({ queryKey: ['my-chats'] });

      const threadHasTitle = Boolean(chat.title?.trim());
      if (
        wasFirstMessageInThread &&
        !threadHasTitle &&
        (peerUserId || isSubchatGroupContext)
      ) {
        const autoTitle = subchatTitleFromFirstMessage(
          outgoingText || attachedFile?.name || ''
        );
        if (autoTitle) {
          queryClient.setQueryData<{
            threads: typeof subchatSummaries;
          }>(['chat', 'subchats', chat.id], (previous) => {
            if (!previous) return previous;
            return {
              threads: previous.threads.map((row) =>
                row.id === chat.id
                  ? {
                      ...row,
                      title: autoTitle,
                      lastMessageAt: response.timestamp,
                      lastMessagePreview: outgoingText || row.lastMessagePreview
                    }
                  : row
              )
            };
          });
        }
        void queryClient.invalidateQueries({
          queryKey: ['chat', 'subchats', chat.id]
        });
      }
    } catch (error) {
      const msg = parseChatSendErrorMessage(error);
      setComposerError(msg);
      showToast(msg, 'ERROR');
    } finally {
      sendInFlightRef.current = false;
      setIsSending(false);
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    setMessageToDelete(messageId);
    setDeleteModalOpen(true);
  };

  const confirmDeleteMessage = async () => {
    if (!messageToDelete) return;

    try {
      setIsDeleting(true);
      // Call the delete API
      await chatApi.deleteMessage(messageToDelete);

      // Remove from local state after successful API call
      setMessages((prev) => prev.filter((msg) => msg.id !== messageToDelete));

      // Invalidate chats list to update message preview
      await queryClient.invalidateQueries({ queryKey: ['my-chats'] });
      showToast(t('messages.chatMessageDeleted'), 'SUCCESS');
      setDeleteModalOpen(false);
      setMessageToDelete(null);
    } catch (error) {
      showToast(
        parseChatSendErrorMessage(error, t('messages.failedToDeleteMessage')),
        'ERROR'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const confirmDeleteThread = async () => {
    if (!chat?.id) return;

    const deletedId = chat.id;
    const remainingSubchats = subchatSummaries.filter(
      (s) => s.id !== deletedId
    );
    const isSubchatDelete =
      (Boolean(peerUserId) || isSubchatGroupContext) &&
      subchatSummaries.length > 0;

    try {
      setIsDeletingThread(true);
      await chatApi.deleteThread(deletedId);
      await queryClient.invalidateQueries({ queryKey: ['my-chats'] });
      void queryClient.invalidateQueries({ queryKey: ['chat', 'subchats'] });
      showToast(
        isSubchatDelete
          ? t('messages.subchatDeleted')
          : t('messages.chatThreadDeleted'),
        'SUCCESS'
      );
      setDeleteThreadModalOpen(false);
      if (remainingSubchats.length > 0) {
        onSelectThread?.(remainingSubchats[0]!.id);
      } else {
        onThreadDeleted?.();
      }
    } catch (error) {
      showToast(
        parseChatSendErrorMessage(
          error,
          t('messages.failedToDeleteChatThread')
        ),
        'ERROR'
      );
    } finally {
      setIsDeletingThread(false);
    }
  };

  const handleArchiveThread = () => {
    setArchiveThreadModalOpen(true);
  };

  const confirmArchiveThread = async () => {
    if (!chat?.id) return;

    try {
      setIsArchivingThread(true);
      await chatApi.archiveThread(chat.id);
      await queryClient.invalidateQueries({ queryKey: ['my-chats'] });
      showToast(t('messages.conversationArchived'), 'SUCCESS');
      setArchiveThreadModalOpen(false);
      onThreadArchived?.();
    } catch (error) {
      showToast(
        parseChatSendErrorMessage(
          error,
          t('messages.failedToArchiveConversation')
        ),
        'ERROR'
      );
    } finally {
      setIsArchivingThread(false);
    }
  };

  const handleRestoreThread = () => {
    setRestoreThreadModalOpen(true);
  };

  const confirmRestoreThread = async () => {
    if (!chat?.id) return;

    try {
      setIsArchivingThread(true);
      await chatApi.unarchiveThread(chat.id);
      await queryClient.invalidateQueries({ queryKey: ['my-chats'] });
      showToast(t('messages.conversationRestored'), 'SUCCESS');
      setRestoreThreadModalOpen(false);
      onThreadRestored?.();
    } catch (error) {
      showToast(
        parseChatSendErrorMessage(
          error,
          t('messages.failedToRestoreConversation')
        ),
        'ERROR'
      );
    } finally {
      setIsArchivingThread(false);
    }
  };

  const getChatTitle = () => {
    if (!chat) return '';
    if (isRoomThread(chat.threadType)) {
      return chat.title || t('chat.groupChatTitle');
    }
    return directParticipantName(chat, authUser?.id);
  };

  const getChatRole = () => {
    if (!chat) return '';
    return directParticipantRole(chat, authUser?.id);
  };

  if (!chat) return null;

  if (!isOpen) return null;

  const isGroupChat = isRoomThread(chat.threadType);
  const avatarNames = getChatListAvatarNames(chat, authUser?.id);
  const headerTitle = getChatTitle();
  const participantCount = chat.participants?.length ?? 0;
  const showSubchatTagsBar =
    listFilter === 'active' &&
    (Boolean(peerUserId) || isGroupChat) &&
    subchatSummaries.length > 0;

  const activeSubchatTags: ChatThreadTagItem[] =
    subchatSummaries.find((row) => row.id === chat.id)?.tags ?? [];

  const showSubchatHeaderLayout =
    showSubchatTagsBar && subchatSummaries.length > 0;

  const peerBreadcrumbLabel = (() => {
    const peerName = directParticipantName(chat, authUser?.id);
    const role = directParticipantRole(chat, authUser?.id);
    if (isGroupChat) {
      return chat.title?.trim() || t('chat.groupChatTitle');
    }
    return role ? `${peerName} (${role})` : peerName;
  })();

  const activeSubchatTitle = (() => {
    const index = subchatSummaries.findIndex((row) => row.id === chat.id);
    if (index < 0) return headerTitle;
    return directThreadTabLabel(
      subchatSummaries[index]!,
      index,
      (number) => t('chat.conversationTabNumber', { number }),
      t('chat.newSubchatUntitled')
    );
  })();

  const mainHeadingTitle = showSubchatHeaderLayout
    ? activeSubchatTitle
    : headerTitle;

  const subchatCountBreadcrumb = t('chat.subchatCountLabel', {
    count: subchatSummaries.length
  });

  const handleSubchatTagsSaved = (tags: ChatThreadTagItem[]) => {
    if (!chat?.id) return;
    queryClient.setQueryData<{
      threads: typeof subchatSummaries;
    }>(['chat', 'subchats', chat.id], (previous) => {
      if (!previous) return previous;
      return {
        threads: previous.threads.map((row) =>
          row.id === chat.id ? { ...row, tags } : row
        )
      };
    });
    setTagsSavedVisible(true);
  };

  const meNames = {
    firstName: authUser?.firstName ?? t('chat.me'),
    lastName: authUser?.lastName ?? ''
  };

  return (
    <div
      className={clsx(
        'flex h-full min-h-0 flex-1 flex-col overflow-hidden',
        chatInteractiveSurfaceClassName,
        isDspVariant && embedded && 'rounded-none'
      )}
    >
      {/* Header — peer breadcrumb, subchat title, actions, chat tags row */}
      <div
        className={clsx(
          'shrink-0 overflow-hidden rounded-t-[12px] border border-mediumDarkBorder bg-white dark:border-base200 dark:bg-base400',
          isDspVariant ? '' : ''
        )}
      >
        <div className="flex items-start justify-between gap-3 p-[12px] lg:p-[20px]">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            {showBackButton ? (
              <button
                type="button"
                onClick={onClose}
                className="mt-1 inline-flex cursor-pointer"
              >
                <Icon
                  name="arrowLeft"
                  strokeWidth="1"
                  className="size-6 stroke-grey500"
                />
              </button>
            ) : null}
            <DspChatAvatar
              firstName={avatarNames.firstName}
              lastName={avatarNames.lastName}
              variant="counterparty"
              size="sm"
              className="mt-0.5 border border-mediumDarkBorder text-[12px]"
            />
            <div className="min-w-0 flex-1">
              {showSubchatHeaderLayout ? (
                <p className="mb-1 truncate text-xs text-grey400 dark:text-[#ffffff]/70">
                  <span>{peerBreadcrumbLabel}</span>
                  <span className="mx-1.5 text-grey400/80" aria-hidden>
                    ›
                  </span>
                  <span>{subchatCountBreadcrumb}</span>
                </p>
              ) : isGroupChat ? (
                <button
                  type="button"
                  onClick={() => setIsParticipantsModalOpen(true)}
                  className="mb-1 cursor-pointer truncate text-left text-xs text-grey400 underline-offset-2 hover:underline"
                >
                  {t('chat.participantCount', { count: participantCount })}
                </button>
              ) : !isDspVariant ? (
                <p className="mb-1 text-xs text-grey400">{getChatRole()}</p>
              ) : null}
              <button
                type="button"
                onClick={
                  isGroupChat && !showSubchatHeaderLayout
                    ? () => setIsParticipantsModalOpen(true)
                    : undefined
                }
                className={clsx(
                  'w-full text-left',
                  isGroupChat &&
                    !showSubchatHeaderLayout &&
                    'cursor-pointer rounded-md hover:opacity-90'
                )}
              >
                <h2
                  className={clsx(
                    'truncate font-bold text-grey500',
                    isDspVariant ? 'text-lg lg:text-xl' : 'text-xl lg:text-2xl'
                  )}
                >
                  {mainHeadingTitle}
                </h2>
              </button>
              {!showSubchatHeaderLayout && isDspVariant && !isGroupChat ? (
                <p className="mt-0.5 truncate text-xs text-grey400 dark:text-[#ffffff]/80">
                  {showBackButton
                    ? chat.lastMessagePreview?.trim() ||
                      t('empty.noMessagesYet')
                    : getChatRole() || t('chat.lastSeenRecently')}
                </p>
              ) : null}
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5 pt-0.5">
            {showSubchatTagsBar ? (
              <Button
                variant="none"
                onClick={() => setSubchatTagsModalOpen(true)}
                className={chatSubchatTagActionButtonClassName}
                aria-label={
                  activeSubchatTags.length > 0
                    ? t('chat.editTags')
                    : t('chat.addTags')
                }
              >
                <Icon
                  name="tag"
                  className={chatSubchatTagActionIconClassName}
                />
                <span>
                  {activeSubchatTags.length > 0
                    ? t('chat.editTags')
                    : t('chat.addTags')}
                </span>
              </Button>
            ) : null}
            {listFilter === 'active' ? (
              <Button
                variant="none"
                onClick={handleArchiveThread}
                isDisabled={isArchivingThread}
                className="cursor-pointer rounded-md p-2 text-muted-foreground hover:bg-muted"
                aria-label={t('chat.archiveConversationAria')}
              >
                <Icon
                  name="archive"
                  className="icon-wrapper h-5 w-5 text-muted-foreground"
                />
              </Button>
            ) : (
              <Button
                variant="none"
                onClick={handleRestoreThread}
                isDisabled={isArchivingThread}
                className="cursor-pointer rounded-md p-2 text-dsp-link hover:bg-muted"
                aria-label={t('chat.restoreConversationAria')}
              >
                <Icon
                  name="reset"
                  className="icon-wrapper h-5 w-5 text-dsp-link"
                />
              </Button>
            )}
            {canDeleteThread && onThreadDeleted ? (
              <Button
                variant="none"
                onClick={() => setDeleteThreadModalOpen(true)}
                className="cursor-pointer rounded-md p-2 text-red hover:bg-red-50 dark:hover:bg-red-950/20"
                aria-label={t('chat.deleteConversationAria')}
              >
                <Icon name="delete" className="h-5 w-5 text-red" />
              </Button>
            ) : null}
          </div>
        </div>

        {showSubchatTagsBar && activeSubchatTags.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-mediumDarkBorder px-[12px] py-3 lg:px-[20px] dark:border-base200">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
              <span className="shrink-0 text-xs font-medium text-grey400">
                {t('chat.chatTagsLabel')}
              </span>
              <ChatHeaderTagKindPills tags={activeSubchatTags} />
            </div>
            {tagsSavedVisible ? (
              <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <Icon
                  name="circlecheckbig"
                  className="icon-wrapper h-4 w-4 text-emerald-600 dark:text-emerald-400"
                />
                {t('chat.tagsSavedIndicator')}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      <ChatParticipantsModal
        isOpen={isParticipantsModalOpen}
        onClose={() => setIsParticipantsModalOpen(false)}
        title={t('modals.participantsWithTitle', { title: headerTitle })}
        threadId={chat.id}
        participants={chat.participants ?? []}
        currentUserId={authUser?.id}
        canManageParticipants={canManageParticipants && isGroupChat}
        onParticipantsChanged={onParticipantsChanged}
      />

      {/* Messages Area — loader lives only here (not in app Layout) */}
      <div
        ref={messagesContainerRef}
        onScroll={handleScroll}
        className={clsx(
          'relative flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden bg-white rounded-b-[12px] border border-mediumDarkBorder border-t-0 p-[12px] lg:p-[20px] dark:bg-base400 dark:border-base200',
          isDspVariant ? dspMessagesTokens.scrollContainer : '',
          isDspVariant ? dspMessagesTokens.messagesArea : ''
        )}
      >
        {isLoadingMessages ? (
          isDspVariant ? (
            <DspMessageThreadSkeleton />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-16">
              <div className="h-10 w-10 shrink-0 animate-spin rounded-full border-2 border-border border-t-blue-600" />
              <p className="text-base font-medium text-foreground">
                {t('chat.loadingMessages')}
              </p>
              {chat?.id && (
                <p className="max-w-lg text-center font-mono text-xs text-muted-foreground">
                  {threadMessagesApiLabel(chat.id)}
                </p>
              )}
              {showInitialLoadSlowHint && (
                <p className="max-w-md text-center text-xs text-muted-foreground">
                  {t('chat.slowLoadHint')}
                </p>
              )}
            </div>
          )
        ) : (
          <>
            {isLoadingMoreMessages && isDspVariant ? (
              <div className="sticky top-0 z-[1] border-b border-border bg-muted/50/95 px-4 py-3 backdrop-blur-sm">
                <Skeleton className="mx-auto h-8 w-40 rounded-full" />
              </div>
            ) : isLoadingMoreMessages ? (
              <div className="sticky top-0 z-[1] flex flex-col items-center gap-2 border-b border-border bg-muted/50/95 py-3 backdrop-blur-sm">
                <div className="h-6 w-6 shrink-0 animate-spin rounded-full border-2 border-border border-t-blue-600" />
                <p className="text-xs text-muted-foreground">
                  {t('chat.loadingOlderMessages')}
                </p>
                {chat?.id && showOlderPageSlowHint && (
                  <p className="max-w-lg px-2 text-center font-mono text-[10px] text-muted-foreground">
                    {threadMessagesApiLabel(chat.id)} (page {currentPage + 1})
                  </p>
                )}
              </div>
            ) : null}

            {messages.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center text-center text-gray-500 py-16">
                <Icon
                  name="notification"
                  className="w-16 h-16 text-muted-foreground/50 mx-auto mb-4"
                />
                <p className="text-lg font-medium">
                  {t('empty.noMessagesYet')}
                </p>
                <p className="text-sm mt-2">{t('empty.startConversation')}</p>
              </div>
            ) : (
              <div className={isDspVariant ? 'space-y-1' : 'space-y-4'}>
                {messages.map((msg, index) => {
                  const isFromMe = msg.senderId === authUser?.id;
                  const dateLabel = isDspVariant
                    ? getDateSeparatorLabel(
                        messages,
                        index,
                        intlLocale,
                        todayLabel
                      )
                    : null;
                  const senderNames = splitDisplayName(
                    msg.senderName ?? messageLabels.unknownUser
                  );

                  const bubble = (
                    <div className="group relative w-fit max-w-full">
                      <div
                        className={clsx(
                          'w-fit max-w-full pt-[9px] pb-[12px] px-[13px] rounded-[10px]',
                          isFromMe
                            ? isDspVariant
                              ? dspMessagesTokens.outgoingBubble
                              : 'bg-blue-600 text-white rounded-br-sm'
                            : isDspVariant
                              ? dspMessagesTokens.incomingBubble
                              : 'bg-card text-foreground rounded-bl-sm shadow-sm'
                        )}
                      >
                        {msg.text?.trim() ? (
                          <p className="text-[12px] leading-relaxed break-words whitespace-pre-wrap">
                            {msg.text.trim()}
                          </p>
                        ) : null}
                        {msg.wasTranslated ? (
                          <p
                            className={clsx(
                              'text-[11px] mt-1 opacity-70',
                              msg.text?.trim() ? undefined : 'mt-0'
                            )}
                            title={msg.originalBody}
                          >
                            {t('chat.translated')}
                          </p>
                        ) : null}
                        {msg.attachment && (
                          <div
                            className={msg.text?.trim() ? 'mt-2' : undefined}
                          >
                            {isChatImageAttachment(
                              msg.attachment.filename || '',
                              msg.attachment.mimeType || ''
                            ) ? (
                              <div className="relative group">
                                <img
                                  src={resolveAttachmentSrc(msg.attachment.url)}
                                  alt={msg.attachment.originalName}
                                  className="max-w-xs rounded-lg cursor-pointer hover:opacity-90 transition-opacity"
                                  onClick={() =>
                                    window.open(
                                      resolveAttachmentSrc(
                                        msg.attachment?.url || ''
                                      ),
                                      '_blank',
                                      'noopener,noreferrer'
                                    )
                                  }
                                />
                                <div className="absolute bottom-2 right-2 bg-black bg-opacity-50 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity">
                                  {t('chat.clickToView')}
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg border border-border">
                                <div
                                  className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                                    msg.attachment.filename?.match(/\.(pdf)$/i)
                                      ? 'bg-red-100'
                                      : msg.attachment.filename?.match(
                                            /\.(doc|docx)$/i
                                          )
                                        ? 'bg-blue-100'
                                        : msg.attachment.filename?.match(
                                              /\.(xls|xlsx)$/i
                                            )
                                          ? 'bg-green-100'
                                          : msg.attachment.filename?.match(
                                                /\.(txt)$/i
                                              )
                                            ? 'bg-muted'
                                            : 'bg-purple-100'
                                  }`}
                                >
                                  <Icon
                                    name="upload"
                                    className={`w-5 h-5 ${
                                      msg.attachment.filename?.match(
                                        /\.(pdf)$/i
                                      )
                                        ? 'text-red-600 dark:text-red-400'
                                        : msg.attachment.filename?.match(
                                              /\.(doc|docx)$/i
                                            )
                                          ? 'text-blue-600 dark:text-blue-400'
                                          : msg.attachment.filename?.match(
                                                /\.(xls|xlsx)$/i
                                              )
                                            ? 'text-green-600'
                                            : msg.attachment.filename?.match(
                                                  /\.(txt)$/i
                                                )
                                              ? 'text-muted-foreground'
                                              : 'text-purple-600'
                                    }`}
                                  />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p
                                    className={`text-sm font-medium truncate ${
                                      isFromMe
                                        ? 'text-blue-100'
                                        : 'text-foreground'
                                    }`}
                                  >
                                    {msg.attachment.originalName}
                                  </p>
                                  <p
                                    className={`text-xs ${
                                      isFromMe
                                        ? 'text-blue-200'
                                        : 'text-muted-foreground'
                                    }`}
                                  >
                                    {t('chat.attachmentFileType', {
                                      type: msg.attachment.filename
                                        ?.split('.')
                                        .pop()
                                        ?.toUpperCase()
                                    })}
                                  </p>
                                </div>
                                <a
                                  href={resolveAttachmentSrc(
                                    msg.attachment.url
                                  )}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={`p-2 rounded-lg hover:bg-muted transition-colors ${
                                    isFromMe
                                      ? 'text-blue-100 hover:bg-blue-700'
                                      : 'text-muted-foreground'
                                  }`}
                                >
                                  <Icon name="download" className="w-4 h-4" />
                                </a>
                              </div>
                            )}
                          </div>
                        )}
                        {isDspVariant && msg.sentAtIso ? (
                          <time
                            dateTime={msg.sentAtIso}
                            className={
                              isFromMe
                                ? dspMessagesTokens.bubbleTimeOutgoing
                                : dspMessagesTokens.bubbleTimeIncoming
                            }
                          >
                            {formatBubbleTime(msg.sentAtIso, intlLocale)}
                          </time>
                        ) : null}
                      </div>
                      {isFromMe && (
                        <button
                          type="button"
                          onClick={() => handleDeleteMessage(msg.id)}
                          className="size-5 absolute -top-2 -right-2 cursor-pointer p-0.75 rounded-full bg-red-500 opacity-0 shadow-lg transition-opacity duration-200 hover:bg-red-600 group-hover:opacity-100"
                          aria-label={t('chat.deleteMessageAria')}
                        >
                          <Icon
                            name="x"
                            strokeWidth="2"
                            className="size-full stroke-[#ffffff]"
                          />
                        </button>
                      )}
                      {!isDspVariant ? (
                        <div className="text-xs text-muted-foreground mt-3">
                          {msg.timestamp}
                        </div>
                      ) : null}
                    </div>
                  );

                  if (isDspVariant) {
                    return (
                      <React.Fragment key={msg.id}>
                        {dateLabel ? (
                          <div className={dspMessagesTokens.dateSeparatorWrap}>
                            <span
                              className={dspMessagesTokens.dateSeparatorPill}
                            >
                              {dateLabel}
                            </span>
                          </div>
                        ) : null}
                        <div
                          className={clsx(
                            'mb-3 flex w-full',
                            isFromMe ? 'justify-end' : 'justify-start'
                          )}
                        >
                          <div
                            className={`flex max-w-[min(100%,32rem)] gap-[10px] ${isFromMe ? 'items-end' : 'items-start'}`}
                          >
                            {!isFromMe ? (
                              <DspChatAvatar
                                firstName={senderNames.firstName}
                                lastName={senderNames.lastName}
                                variant="counterparty"
                                size="sm"
                                className="bg-grey200! text-grey500! text-[12px] dark:bg-[#ffffff]! dark:text-[#101828]!"
                              />
                            ) : null}
                            {bubble}
                            {isFromMe ? (
                              <DspChatAvatar
                                firstName={meNames.firstName}
                                lastName={meNames.lastName}
                                variant="counterparty"
                                size="sm"
                                className="bg-grey200! text-grey500! text-[12px] dark:bg-dsp-hub-accent-surface dark:text-foreground!"
                              />
                            ) : null}
                          </div>
                        </div>
                      </React.Fragment>
                    );
                  }

                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isFromMe ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`w-fit max-w-lg ${isFromMe ? 'order-2' : 'order-1'}`}
                      >
                        {!isFromMe && (
                          <div className="flex items-center gap-2 mb-2">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-sm text-foreground">
                                {msg.senderName}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {msg.senderRole}
                              </span>
                            </div>
                          </div>
                        )}
                        {bubble}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Message Input */}
      <div
        className={clsx(
          isDspVariant ? dspMessagesTokens.composerFooter : 'messageInputFooter'
        )}
      >
        {composerError ? (
          <div
            className="mb-3 rounded-lg border border-red-200 dark:border-red-700 bg-red-50 dark:bg-red-900/40 px-3 py-2 text-sm text-red-800 dark:text-red-400"
            role="alert"
          >
            {composerError}
          </div>
        ) : null}
        {attachedFile && (
          <div className="flex items-center gap-[12px] bg-white border border-mediumDarkBorder rounded-lg py-2 px-3 pr-2 mb-[10px] dark:bg-base400 dark:border-base200">
            {attachmentPreviewUrl ? (
              <div className="size-[40px] rounded-md overflow-hidden shrink-0">
                <img
                  src={attachmentPreviewUrl}
                  alt={attachedFile.name}
                  className="size-full! object-cover object-center"
                />
              </div>
            ) : null}
            <div className="flex items-center justify-between w-full">
              <div className="flex min-w-0 items-center gap-2">
                {!attachmentPreviewUrl && (
                  <Icon
                    name="paperclip"
                    className="size-5 shrink-0 stroke-grey500"
                  />
                )}
                <span className="truncate text-[12px] text-grey500 max-w-xs">
                  {attachedFile.name}
                </span>
                <span className="shrink-0 text-[10px] text-grey400 dark:text-[#ffffff] dark:opacity-80">
                  ({(attachedFile.size / 1024).toFixed(1)} KB)
                </span>
              </div>
              <button
                type="button"
                onClick={requestRemoveAttachment}
                className="inline-flex size-6 cursor-pointer"
                aria-label={t('chat.removeAttachmentAria')}
              >
                <Icon
                  name="x"
                  strokeWidth="2"
                  className="size-full rounded-full p-0.75 stroke-red-600 hover:bg-red-600/5"
                />
              </button>
            </div>
          </div>
        )}
        <div
          className={clsx(
            'flex',
            isDspVariant ? 'w-full' : 'items-end gap-2.5'
          )}
        >
          {isDspVariant ? (
            <div className={dspMessagesTokens.composerBar}>
              <input
                ref={fileInputRef}
                type="file"
                id="file-upload"
                onChange={handleFileUpload}
                className="hidden"
                accept={CHAT_ATTACHMENT_ACCEPT_ATTR}
              />
              <label
                htmlFor="file-upload"
                className={clsx(
                  'inline-block cursor-pointer shrink-0 size-[22px] lg:size-[24px]'
                  // dspMessagesTokens.composerIcon
                )}
              >
                <Icon
                  name="paperclip"
                  strokeWidth="1"
                  className="size-full stroke-grey500"
                />
              </label>
              <div className={dspMessagesTokens.composerInput}>
                <textarea
                  ref={composerInputRef}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (composerError) setComposerError(null);
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder={t('chat.typeMessagePlaceholder')}
                  className={clsx('textareaRG', dspMessagesTokens.composerText)}
                  rows={1}
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  void handleSendMessage();
                }}
                disabled={(!message.trim() && !attachedFile) || isSending}
                // className={dspMessagesTokens.composerSend}
                className="shrink-0 flex items-center justify-center p-1.5 pr-2 rounded-md bg-success700 cursor-pointer size-[28px] lg:size-[32px]"
                aria-label={t('chat.sendMessageAria')}
              >
                {isSending ? (
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                ) : (
                  <Icon
                    name="send"
                    strokeWidth="2"
                    className="size-full stroke-[#ffffff]"
                  />
                )}
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-end gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  id="file-upload"
                  onChange={handleFileUpload}
                  className="hidden"
                  accept={CHAT_ATTACHMENT_ACCEPT_ATTR}
                />
                <label
                  htmlFor="file-upload"
                  className="flex cursor-pointer items-center justify-center rounded-2xl border border-border p-3 transition-colors hover:bg-muted/50"
                >
                  <Icon
                    name="paperclip"
                    className="icon-wrapper h-5 w-5 text-muted-foreground"
                  />
                </label>
              </div>
              <div className="flex-1">
                <textarea
                  ref={composerInputRef}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (composerError) setComposerError(null);
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder={t('chat.typeMessagePlaceholder')}
                  className="w-full resize-none rounded-2xl border border-border bg-background px-4 py-3 text-foreground placeholder:text-muted-foreground focus:border-border focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={1}
                  style={{ minHeight: '48px', maxHeight: '120px' }}
                />
              </div>
              <Button
                variant="filled"
                onClick={() => {
                  void handleSendMessage();
                }}
                isDisabled={(!message.trim() && !attachedFile) || isSending}
                className="flex items-center gap-2 rounded-2xl bg-blue-600 px-6 py-3 hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSending ? (
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                ) : (
                  <>
                    <Icon name="sendplane" className="w-4 h-4" />
                    {t('chat.send')}
                  </>
                )}
              </Button>
            </>
          )}
        </div>
        {!isDspVariant ? (
          <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
            <span>{t('chat.composerHint')}</span>
            <span>{t('chat.messageCount', { count: messages.length })}</span>
          </div>
        ) : null}
      </div>

      {/* Delete Confirmation Modal */}
      <DeleteModal
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setMessageToDelete(null);
        }}
        onConfirm={confirmDeleteMessage}
        title={t('modals.deleteMessageTitle')}
        description={t('modals.deleteMessageDescription')}
        confirmButtonText={t('modals.deleteMessageConfirm')}
        cancelButtonText={t('modals.keepMessage')}
        isLoading={isDeleting}
      />

      <DeleteModal
        isOpen={removeAttachmentModalOpen}
        onClose={() => setRemoveAttachmentModalOpen(false)}
        onConfirm={confirmRemoveAttachment}
        title={t('modals.removeAttachmentTitle')}
        description={t('modals.removeAttachmentDescription')}
        confirmButtonText={t('modals.removeAttachmentConfirm')}
        cancelButtonText={t('modals.keepAttachment')}
        className="!max-w-[520px]"
      />

      {canDeleteThread && onThreadDeleted ? (
        <ConfirmationModal
          isOpen={deleteThreadModalOpen}
          onClose={() => setDeleteThreadModalOpen(false)}
          onConfirm={confirmDeleteThread}
          title={
            showSubchatHeaderLayout
              ? t('modals.deleteSubchatTitle')
              : t('modals.deleteConversationTitle')
          }
          description={
            showSubchatHeaderLayout
              ? t('modals.deleteSubchatDescription', {
                  name: mainHeadingTitle
                })
              : t('modals.deleteConversationDescription')
          }
          confirmButtonText={t('common:buttons.delete')}
          cancelButtonText={t('common:buttons.cancel')}
          confirmButtonVariant="danger"
          iconName="delete"
          isLoading={isDeletingThread}
        />
      ) : null}

      <ConfirmationModal
        isOpen={archiveThreadModalOpen}
        onClose={() => setArchiveThreadModalOpen(false)}
        onConfirm={() => void confirmArchiveThread()}
        title={t('modals.archiveConversationTitle')}
        description={t('modals.archiveConversationDescription')}
        confirmButtonText={t('modals.archive')}
        cancelButtonText={t('common:buttons.cancel')}
        iconName="archive"
        confirmButtonVariant="filled"
        isLoading={isArchivingThread}
      />

      <ConfirmationModal
        isOpen={restoreThreadModalOpen}
        onClose={() => setRestoreThreadModalOpen(false)}
        onConfirm={() => void confirmRestoreThread()}
        title={t('modals.restoreConversationTitle')}
        description={t('modals.restoreConversationDescription')}
        confirmButtonText={t('modals.restore')}
        cancelButtonText={t('common:buttons.cancel')}
        iconName="reset"
        confirmButtonVariant="filled"
        isLoading={isArchivingThread}
      />

      {showSubchatTagsBar && chat?.id ? (
        <ChatSubchatAssignTagsModal
          isOpen={subchatTagsModalOpen}
          onClose={() => setSubchatTagsModalOpen(false)}
          threadId={chat.id}
          initialTags={activeSubchatTags}
          onSaved={handleSubchatTagsSaved}
        />
      ) : null}
    </div>
  );
};

export default ChatDetailPage;
