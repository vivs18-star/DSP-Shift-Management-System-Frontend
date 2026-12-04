import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  userRepository,
  type DspChatAdminContact
} from '@api/repositories/user';
import { isFamilyPortalRole } from '@api/types/user.dto';
import ChatDetailPage from '@features/admin/ActionCenter/components/ChatDetailPage';
import ChatInboxFilterTabs, {
  type ChatInboxFilter
} from '@features/admin/ActionCenter/components/ChatInboxFilterTabs';
import ConversationRowActionModals from '@features/admin/ActionCenter/components/ConversationRowActionModals';
import DspNewMessageModal from '@features/admin/ActionCenter/components/DspNewMessageModal';
import { useConversationRowActions } from '@features/admin/ActionCenter/hooks/useConversationRowActions';
import { parseChatSendErrorMessage } from '@features/admin/ActionCenter/utils/chatAttachmentRules';
import {
  fetchMyChatThreadById,
  filterChatsBySearch,
  inboxDisplayTotal,
  mergeSelectedChatIntoInbox,
  resolveChatThreadById
} from '@features/admin/ActionCenter/utils/chatInboxList';
import { chatInteractiveSurfaceClassName } from '@features/admin/ActionCenter/utils/chatModalStyles';
import { directParticipantName } from '@features/admin/ActionCenter/utils/chatParticipants';
import {
  buildPeerInboxGroups,
  groupContainsThreadId,
  participantIdsForNewSubchat,
  type PeerInboxGroup
} from '@features/admin/ActionCenter/utils/chatPeerInboxGroups';
import {
  clearLastOpenChat,
  readLastOpenChat,
  writeLastOpenChat
} from '@features/admin/ActionCenter/utils/lastOpenChatStorage';
import { markThreadReadInBackground } from '@features/admin/ActionCenter/utils/myChatsCache';
import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import { DspConversationListSkeleton } from '@lib/Common/Skeleton';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';

import {
  CHAT_MESSAGE_SOCKET_EVENT,
  chatApi,
  type ChatParticipantResponse,
  type ChatThreadResponse,
  type CreateThreadResult
} from '@/api/chat';
import { showToast } from '@/helper';
import { useSocketListener } from '@/hooks/socket';
import { useConversationListState } from '@/hooks/useConversationListState';
import { useDebounce } from '@/hooks/useDebounce';
import { useMyChats } from '@/hooks/useMyChats';

import PeerConversationSidebarGroup from './components/PeerConversationSidebarGroup';
import { dspMessagesTokens } from './utils/dspMessagesTokens';
import { hasDspNewMessageDraft } from './utils/dspNewMessageDraftStorage';

import type { ActionCenterNavigationState } from '@features/admin/ActionCenter/utils/actionCenterNavigation';

const recipientDisplayName = (
  recipient: DspChatAdminContact,
  adminFallback: string
) => {
  const full =
    `${recipient.firstName ?? ''} ${recipient.lastName ?? ''}`.trim();
  return full || recipient.email || adminFallback;
};

const DspMessagesScreen = () => {
  const { t } = useTranslation(['actionCenter', 'dsp']);
  const queryClient = useQueryClient();
  const authUser = useAppSelector(currentUser);
  const isFamilyPortal = isFamilyPortalRole(authUser?.role?.slug);
  const { isPhoneLayout } = useResponsiveLayout();
  const location = useLocation();
  const navigate = useNavigate();
  const [selectedChat, setSelectedChat] = useState<ChatThreadResponse | null>(
    null
  );
  const [isDspNewMessageOpen, setIsDspNewMessageOpen] = useState(false);
  const [hasMessageDraft, setHasMessageDraft] = useState(() =>
    hasDspNewMessageDraft(authUser?.id)
  );
  const [showSearch, setShowSearch] = useState(false);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search.trim(), 300);
  const [listFilter, setListFilter] = useState<ChatInboxFilter>('active');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const pendingOpenChatIdRef = useRef<string | null>(null);
  const consumedOpenChatRef = useRef<string | null>(null);
  const didTryRestoreRef = useRef(false);

  useEffect(() => {
    const state = location.state as ActionCenterNavigationState | null;
    const chatToOpen = state?.openChat;
    if (!chatToOpen?.id) return;
    if (consumedOpenChatRef.current === chatToOpen.id) return;

    consumedOpenChatRef.current = chatToOpen.id;
    pendingOpenChatIdRef.current = chatToOpen.id;
    setSelectedChat(chatToOpen);
    navigate(location.pathname, { replace: true, state: {} });
  }, [location.state, location.pathname, navigate]);

  useEffect(() => {
    setHasMessageDraft(hasDspNewMessageDraft(authUser?.id));
  }, [authUser?.id]);

  const handleSearchToggle = useCallback(() => {
    if (showSearch) {
      setSearch('');
      setShowSearch(false);
      return;
    }
    setShowSearch(true);
  }, [showSearch]);

  useEffect(() => {
    if (showSearch) {
      searchInputRef.current?.focus();
    }
  }, [showSearch]);

  const { data: dspChatAdmin } = useQuery({
    queryKey: ['user', 'my-chat-admin'],
    queryFn: async () => {
      const envelope = await userRepository.getMyChatAdmin();
      return envelope.data as DspChatAdminContact;
    },
    staleTime: 60_000,
    retry: false,
    enabled: !isFamilyPortal
  });

  const {
    data: chatsPage,
    isLoading: isChatsQueryLoading,
    isError: isChatsError
  } = useMyChats({
    page: 1,
    limit: 50,
    search: debouncedSearch,
    archived: listFilter === 'archived'
  });

  const chats = useMemo(() => chatsPage?.items ?? [], [chatsPage]);
  // A failed load settles like an empty one, so the panel leaves its skeleton.
  const isChatsLoading = isChatsQueryLoading && !isChatsError;
  const filteredChats = useMemo(
    () => filterChatsBySearch(chats, search, authUser?.id),
    [authUser?.id, chats, search]
  );
  const chatTotal = chatsPage?.meta?.total ?? chats.length;
  const mergedInboxChats = useMemo(
    () =>
      mergeSelectedChatIntoInbox(
        filteredChats,
        selectedChat,
        listFilter,
        search,
        authUser?.id
      ),
    [authUser?.id, filteredChats, listFilter, search, selectedChat]
  );
  const peerInboxGroups = useMemo(
    () => buildPeerInboxGroups(mergedInboxChats, authUser?.id),
    [authUser?.id, mergedInboxChats]
  );
  const inboxTotal = useMemo(
    () =>
      search.trim()
        ? peerInboxGroups.length
        : inboxDisplayTotal(chatTotal, filteredChats, mergedInboxChats, search),
    [chatTotal, filteredChats, mergedInboxChats, peerInboxGroups.length, search]
  );

  const [expandedGroupKeys, setExpandedGroupKeys] = useState<Set<string>>(
    () => new Set()
  );
  const [creatingSubchatForGroupKey, setCreatingSubchatForGroupKey] = useState<
    string | null
  >(null);

  const autoExpandedForThreadIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!selectedChat?.id) return;
    if (autoExpandedForThreadIdRef.current === selectedChat.id) return;
    const match = peerInboxGroups.find((g) =>
      groupContainsThreadId(g, selectedChat.id)
    );
    if (!match) return;
    autoExpandedForThreadIdRef.current = selectedChat.id;
    setExpandedGroupKeys((prev) =>
      prev.size === 1 && prev.has(match.key) ? prev : new Set([match.key])
    );
  }, [peerInboxGroups, selectedChat?.id]);

  const refreshSelectedChat = useCallback(async () => {
    if (!selectedChat?.id) return;

    try {
      const found = await fetchMyChatThreadById(selectedChat.id);
      if (found) {
        setSelectedChat(found.chat);
        if (found.listFilter !== listFilter) {
          setListFilter(found.listFilter);
        }
      } else {
        setSelectedChat(null);
      }
    } catch {
      setSelectedChat(null);
    }
  }, [listFilter, selectedChat?.id]);

  useEffect(() => {
    if (isChatsLoading || !selectedChat?.id) return;
    if (chats.some((chat) => chat.id === selectedChat.id)) return;
    void refreshSelectedChat();
  }, [chats, isChatsLoading, refreshSelectedChat, selectedChat?.id]);

  useEffect(() => {
    if (pendingOpenChatIdRef.current) {
      pendingOpenChatIdRef.current = null;
      return;
    }
    setSelectedChat(null);
  }, [listFilter]);

  useEffect(() => {
    if (selectedChat?.id && authUser?.id) {
      writeLastOpenChat('dsp', authUser.id, {
        chatId: selectedChat.id,
        listFilter
      });
    }
  }, [authUser?.id, listFilter, selectedChat?.id]);

  useEffect(() => {
    if (isChatsLoading) return;

    if (selectedChat?.id) {
      didTryRestoreRef.current = true;
      return;
    }

    const pendingId = pendingOpenChatIdRef.current;
    if (pendingId) {
      const matched = chats.find((thread) => thread.id === pendingId);
      if (matched) {
        setSelectedChat(matched);
        pendingOpenChatIdRef.current = null;
        didTryRestoreRef.current = true;
      }
      return;
    }

    if (didTryRestoreRef.current) return;

    const last = readLastOpenChat('dsp', authUser?.id);
    if (!last) {
      didTryRestoreRef.current = true;
      return;
    }

    const matched = chats.find((thread) => thread.id === last.chatId);
    if (matched) {
      setSelectedChat(matched);
      didTryRestoreRef.current = true;
      return;
    }

    if (last.listFilter !== listFilter) {
      pendingOpenChatIdRef.current = last.chatId;
      setListFilter(last.listFilter);
      return;
    }

    didTryRestoreRef.current = true;
  }, [authUser?.id, chats, isChatsLoading, listFilter, selectedChat?.id]);

  const openNewMessage = useCallback(() => {
    setIsDspNewMessageOpen(true);
  }, []);

  useSocketListener(
    CHAT_MESSAGE_SOCKET_EVENT,
    useCallback(() => {
      void queryClient.invalidateQueries({ queryKey: ['my-chats'] });
    }, [queryClient])
  );

  const connectedContactName = useMemo(() => {
    const adminFallback = t('messages.adminFallback', { ns: 'dsp' });
    if (selectedChat) {
      const name = directParticipantName(selectedChat, authUser?.id);
      if (name && name !== t('messageCard.user')) return name;
    }
    if (dspChatAdmin) return recipientDisplayName(dspChatAdmin, adminFallback);
    return adminFallback;
  }, [authUser?.id, dspChatAdmin, selectedChat, t]);

  const handleChatSelect = useCallback(
    (chat: ChatThreadResponse) => {
      if (selectedChat?.id === chat.id) return;
      setSelectedChat(chat);
      markThreadReadInBackground(queryClient, chat.id, authUser?.id, {
        onError: () => {
          showToast('Could not mark conversation as read.', 'ERROR');
        }
      });
    },
    [authUser?.id, queryClient, selectedChat?.id]
  );

  const handleSelectPeerThread = useCallback(
    async (threadId: string) => {
      if (selectedChat?.id === threadId) return;
      const resolved = await resolveChatThreadById(threadId, [
        ...chats,
        ...mergedInboxChats,
        ...(selectedChat ? [selectedChat] : [])
      ]);
      if (!resolved) return;
      setSelectedChat(resolved);
      markThreadReadInBackground(queryClient, resolved.id, authUser?.id, {
        onError: () => {
          showToast('Could not mark conversation as read.', 'ERROR');
        }
      });
    },
    [authUser?.id, chats, mergedInboxChats, queryClient, selectedChat]
  );

  const handleCreateSubchatForGroup = useCallback(
    async (group: PeerInboxGroup, title: string) => {
      const participantIds = participantIdsForNewSubchat(group, authUser?.id);
      if (participantIds.length === 0) return;
      setCreatingSubchatForGroupKey(group.key);
      try {
        const result = await chatApi.createThread({
          participantIds,
          forceNew: true,
          title
        });
        await queryClient.invalidateQueries({ queryKey: ['my-chats'] });
        await handleSelectPeerThread(result.threadId);
      } catch (error) {
        showToast(
          parseChatSendErrorMessage(error, t('chat.subchatCreateFailed')),
          'ERROR'
        );
        throw error;
      } finally {
        setCreatingSubchatForGroupKey(null);
      }
    },
    [authUser?.id, handleSelectPeerThread, queryClient, t]
  );

  const handleBackToList = useCallback(() => {
    const closing = selectedChat;
    didTryRestoreRef.current = true;
    clearLastOpenChat('dsp', authUser?.id);
    setSelectedChat(null);
    if (closing?.id) {
      markThreadReadInBackground(queryClient, closing.id, authUser?.id, {
        onError: () => {
          showToast('Could not mark conversation as read.', 'ERROR');
        }
      });
    }
  }, [authUser?.id, queryClient, selectedChat]);

  const handleThreadArchived = useCallback(() => {
    didTryRestoreRef.current = true;
    clearLastOpenChat('dsp', authUser?.id);
    setSelectedChat(null);
    void queryClient.invalidateQueries({ queryKey: ['my-chats'] });
  }, [authUser?.id, queryClient]);

  const handleThreadRestored = useCallback(() => {
    didTryRestoreRef.current = true;
    clearLastOpenChat('dsp', authUser?.id);
    setSelectedChat(null);
    setListFilter('active');
    void queryClient.invalidateQueries({ queryKey: ['my-chats'] });
  }, [authUser?.id, queryClient]);

  const rowActions = useConversationRowActions({
    onArchived: (_chat, archivedIds) => {
      if (selectedChat?.id && archivedIds.includes(selectedChat.id)) {
        didTryRestoreRef.current = true;
        clearLastOpenChat('dsp', authUser?.id);
        setSelectedChat(null);
      }
    },
    onRestored: () => {
      didTryRestoreRef.current = true;
      clearLastOpenChat('dsp', authUser?.id);
      setSelectedChat(null);
      setListFilter('active');
    }
  });

  const handleDspChatCreated = useCallback(
    async ({
      result,
      selectedRecipients,
      conversationName
    }: {
      result: CreateThreadResult;
      selectedRecipients: DspChatAdminContact[];
      conversationName?: string;
    }) => {
      setIsDspNewMessageOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['my-chats'] });

      let nextChat: ChatThreadResponse | null = null;
      try {
        const refreshed = await chatApi.getMyChats({
          page: 1,
          limit: 50,
          archived: false
        });
        nextChat =
          refreshed.items.find((thread) => thread.id === result.threadId) ??
          null;
      } catch {
        /* fallback below */
      }

      if (nextChat) {
        setSelectedChat(nextChat);
        return;
      }

      const otherParticipants: ChatParticipantResponse[] =
        selectedRecipients.map((recipient) => ({
          userId: recipient.id,
          user: {
            id: recipient.id,
            firstName: recipient.firstName ?? '',
            lastName: recipient.lastName ?? '',
            email: recipient.email,
            role: recipient.role
              ? {
                  id: recipient.role.slug,
                  name: recipient.role.name,
                  slug: recipient.role.slug
                }
              : undefined
          }
        }));

      const me: ChatParticipantResponse | null = authUser?.id
        ? {
            userId: authUser.id,
            user: {
              id: authUser.id,
              firstName: authUser.firstName ?? '',
              lastName: authUser.lastName ?? '',
              email: authUser.email,
              role: authUser.role
                ? {
                    id: authUser.role.id,
                    name: authUser.role.name,
                    slug: authUser.role.slug
                  }
                : undefined
            }
          }
        : null;

      setSelectedChat({
        id: result.threadId,
        threadType: result.threadType,
        title: conversationName?.trim() || null,
        participants: [me, ...otherParticipants].filter(
          (p): p is ChatParticipantResponse => p !== null
        ),
        lastMessageAt: new Date().toISOString()
      });
    },
    [authUser, queryClient]
  );

  const showList = !isPhoneLayout || !selectedChat;
  const showThread = !isPhoneLayout || Boolean(selectedChat);
  const conversationListState = useConversationListState({
    isLoading: isChatsQueryLoading,
    isError: isChatsError,
    count: peerInboxGroups.length
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {showList && !isPhoneLayout ? (
        <div className={dspMessagesTokens.connectionBanner}>
          {t('messages.connectedWith', { ns: 'dsp' })}{' '}
          <span className="text-dsp-link">{connectedContactName}</span>
          {t('messages.canSendReceiveFrom', { ns: 'dsp' })}{' '}
          <span className="text-dsp-link">{connectedContactName}</span>.
        </div>
      ) : null}

      <div
        className={clsx(
          'flex min-h-0 flex-1 overflow-hidden',
          chatInteractiveSurfaceClassName
          // isPhoneLayout
          //   ? 'flex-col rounded-none border-0'
          //   : 'flex-row rounded-lg border border-border'
        )}
      >
        {showList && (
          <aside
            className={clsx(
              'flex min-h-0 flex-col overflow-x-hidden border border-mediumDarkBorder rounded-[12px] bg-white w-full min-w-full mr-0 md:mr-[10px] md:min-w-[280px] md:w-[280px] lg:min-w-[320px] lg:w-[320px] lg:mr-[16px] dark:bg-base400 dark:border-base200'
              // isPhoneLayout
              //   ? 'w-full flex-1'
              //   : 'w-[min(100%,320px)] shrink-0 border-r xl:w-[360px]'
            )}
          >
            <div className="flex flex-col gap-2.5 px-3.5 py-3.5">
              <ChatInboxFilterTabs
                value={listFilter}
                onChange={setListFilter}
              />
              <div className="flex items-center justify-between gap-2 border-b-[1px] border-b-mediumDarkBorder pb-[10px] dark:border-b-base200">
                <h2 className="text-[18px] font-semibold text-grey500 truncate">
                  {isPhoneLayout
                    ? t('chat.chatTitle')
                    : t('chat.conversationsTitle')}
                </h2>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleSearchToggle}
                    aria-expanded={showSearch}
                    aria-label={
                      showSearch
                        ? t('chat.closeSearchAria')
                        : t('chat.searchConversationsAria')
                    }
                    className={dspMessagesTokens.conversationSearchToggle}
                  >
                    <Icon
                      name={showSearch ? 'close' : 'search'}
                      className="icon-wrapper h-4 w-4 text-muted-foreground"
                    />
                  </button>
                  {isPhoneLayout && listFilter === 'active' ? (
                    <button
                      type="button"
                      onClick={openNewMessage}
                      aria-label={t('messages.newMessageAria', { ns: 'dsp' })}
                      className={dspMessagesTokens.conversationSearchToggle}
                    >
                      <Icon
                        name="pencilLine"
                        className="icon-wrapper h-4 w-4 text-muted-foreground"
                      />
                    </button>
                  ) : null}
                </div>
              </div>
              {!isPhoneLayout && listFilter === 'active' ? (
                <>
                  <button
                    type="button"
                    onClick={openNewMessage}
                    className="cursor-pointer flex items-center justify-center gap-1 py-1 px-2 rounded-md bg-dsp-cta text-[12px] text-on-brand h-[36px] lg:h-[40px]"
                  >
                    <Icon
                      name="plus"
                      strokeWidth="2"
                      className="size-[18px] stroke-[#ffffff]"
                    />
                    <span className="inline-block text-[12px] font-medium text-[#ffffff]">
                      {hasMessageDraft
                        ? t('messages.newChatDraft', { ns: 'dsp' })
                        : t('buttons.newChat')}
                    </span>
                  </button>
                </>
              ) : null}
              {hasMessageDraft ? (
                <p className="text-xs text-grey500">
                  {t('messages.savedMessageDraft', { ns: 'dsp' })}
                </p>
              ) : null}
              {!isChatsLoading && inboxTotal > 0 ? (
                <p className="text-[11px] text-muted-foreground hidden">
                  {t('chat.showingConversations', {
                    count: peerInboxGroups.length,
                    total: inboxTotal
                  })}
                </p>
              ) : null}
              {showSearch ? (
                <div className="relative">
                  <Icon
                    name="search"
                    strokeWidth="2"
                    className="size-[18px] absolute top-[8px] left-[8px] stroke-grey500"
                  />
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={t('chat.searchConversations')}
                    className="inputRG pl-[30px]!"
                  />
                </div>
              ) : null}
            </div>

            <div
              className={clsx(
                'relative min-h-0 flex-1 overflow-y-auto px-3.5 pb-4',
                dspMessagesTokens.scrollContainer
              )}
            >
              {conversationListState === 'loading' ? (
                <DspConversationListSkeleton count={6} />
              ) : conversationListState === 'empty' ? (
                <div className="px-4 py-10 text-center">
                  <p className="text-sm text-muted-foreground">
                    {listFilter === 'archived'
                      ? search.trim()
                        ? t('chat.noArchivedSearchResults')
                        : t('chat.noArchived')
                      : search.trim()
                        ? t('chat.noSearchResults')
                        : t('chat.noConversations')}
                  </p>
                  {listFilter === 'active' ? (
                    <button
                      type="button"
                      onClick={openNewMessage}
                      className="mt-3 cursor-pointer text-sm font-medium text-dsp-link hover:underline"
                    >
                      {t('chat.startChat')}
                    </button>
                  ) : null}
                </div>
              ) : (
                peerInboxGroups.map((group) => (
                  <PeerConversationSidebarGroup
                    key={group.key}
                    group={group}
                    currentUserId={authUser?.id}
                    selectedThreadId={selectedChat?.id ?? null}
                    isExpanded={expandedGroupKeys.has(group.key)}
                    onToggleExpand={() => {
                      setExpandedGroupKeys((prev) =>
                        prev.has(group.key) ? new Set() : new Set([group.key])
                      );
                    }}
                    listFilter={listFilter}
                    canCreateSubchat={listFilter === 'active'}
                    isCreatingSubchat={creatingSubchatForGroupKey === group.key}
                    isActionLoading={
                      rowActions.rowActionChatId === group.headlineThread.id
                    }
                    onSelectThread={(thread) => void handleChatSelect(thread)}
                    onCreateSubchat={(title) =>
                      handleCreateSubchatForGroup(group, title)
                    }
                    onArchive={rowActions.handleRowArchiveRequest}
                    onRestore={rowActions.handleRowRestoreRequest}
                  />
                ))
              )}
            </div>
          </aside>
        )}

        {showThread ? (
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            {selectedChat ? (
              <ChatDetailPage
                isOpen
                variant="dsp"
                embedded={!isPhoneLayout}
                showBackButton={isPhoneLayout}
                listFilter={listFilter}
                onClose={() => void handleBackToList()}
                onThreadArchived={handleThreadArchived}
                onThreadRestored={handleThreadRestored}
                onParticipantsChanged={() => void refreshSelectedChat()}
                chat={selectedChat}
                inboxThreads={chats}
                onSelectThread={(threadId) => {
                  void handleSelectPeerThread(threadId);
                }}
              />
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
                <Icon
                  name="messagecheck"
                  className="icon-wrapper h-12 w-12 text-muted-foreground/40"
                />
                <p className="text-sm text-muted-foreground">
                  {t('chat.selectConversation')}
                </p>
                {listFilter === 'active' ? (
                  <Button
                    variant="filled"
                    title={t('buttons.newChat')}
                    icon={
                      <Icon
                        name="plus"
                        className="icon-wrapper h-4 w-4 text-white"
                      />
                    }
                    isIconFirst
                    onClick={openNewMessage}
                    className="rounded-md! border-border!"
                  />
                ) : null}
              </div>
            )}
          </div>
        ) : null}
      </div>

      <DspNewMessageModal
        isOpen={isDspNewMessageOpen}
        onClose={() => setIsDspNewMessageOpen(false)}
        onCreated={handleDspChatCreated}
        onDraftChange={setHasMessageDraft}
      />

      <ConversationRowActionModals rowActions={rowActions} />
    </div>
  );
};

export default DspMessagesScreen;
