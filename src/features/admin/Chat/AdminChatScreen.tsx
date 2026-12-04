import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import ChatDetailPage from '@features/admin/ActionCenter/components/ChatDetailPage';
import ChatInboxFilterTabs, {
  type ChatInboxFilter
} from '@features/admin/ActionCenter/components/ChatInboxFilterTabs';
import ConversationRowActionModals from '@features/admin/ActionCenter/components/ConversationRowActionModals';
import { useConversationRowActions } from '@features/admin/ActionCenter/hooks/useConversationRowActions';
import { parseChatSendErrorMessage } from '@features/admin/ActionCenter/utils/chatAttachmentRules';
import { isChatAdminRole } from '@features/admin/ActionCenter/utils/chatCapabilities';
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
import PeerConversationSidebarGroup from '@features/Caregiver/Messages/components/PeerConversationSidebarGroup';
import { dspMessagesTokens } from '@features/Caregiver/Messages/utils/dspMessagesTokens';
import { showToast } from '@helper/index';
import usePermission from '@hooks/usePermission';
import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import Button from '@lib/Common/Button';
import ConfirmationModal from '@lib/Common/ConfirmationModal';
import Icon from '@lib/Common/Icon';
import { DspConversationListSkeleton } from '@lib/Common/Skeleton';
import { currentUser, type UserState } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import { useQueryClient } from '@tanstack/react-query';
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
import UsersModal, { type ChatCreatedPayload } from '@/components/UsersModal';
import { useSocketListener } from '@/hooks/socket';
import { useConversationListState } from '@/hooks/useConversationListState';
import { useDebounce } from '@/hooks/useDebounce';
import { useMyChats } from '@/hooks/useMyChats';
import { UserModalType } from '@/types';

import type { ActionCenterNavigationState } from '@features/admin/ActionCenter/utils/actionCenterNavigation';

const synthesizeNewChatThread = (
  result: CreateThreadResult,
  selectedUsers: UserModalType[],
  conversationName: string | undefined,
  authUser: UserState | null
): ChatThreadResponse => {
  const splitName = (full: string): { firstName: string; lastName: string } => {
    const trimmed = full.trim();
    if (!trimmed) return { firstName: '', lastName: '' };
    const parts = trimmed.split(/\s+/);
    const firstName = parts.shift() ?? '';
    const lastName = parts.join(' ');
    return { firstName, lastName };
  };

  const meParticipant: ChatParticipantResponse | null = authUser?.id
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

  const otherParticipants: ChatParticipantResponse[] = selectedUsers.map(
    (user) => {
      const { firstName, lastName } = splitName(user.name);
      return {
        userId: user.id,
        user: {
          id: user.id,
          firstName,
          lastName,
          email: user.email,
          role: user.role
            ? { id: user.role, name: user.role, slug: user.role }
            : undefined
        }
      };
    }
  );

  return {
    id: result.threadId,
    threadType: result.threadType,
    title: conversationName?.trim() || null,
    participants: meParticipant
      ? [meParticipant, ...otherParticipants]
      : otherParticipants,
    lastMessageAt: new Date().toISOString()
  };
};

const AdminChatScreen = () => {
  const { t } = useTranslation(['actionCenter', 'common']);
  const queryClient = useQueryClient();
  const authUser = useAppSelector(currentUser);
  const { isPhoneLayout } = useResponsiveLayout();
  const location = useLocation();
  const navigate = useNavigate();
  const messagesPerm = usePermission('MESSAGES');
  const isChatAdmin = isChatAdminRole(authUser?.role?.slug);
  const canDeleteThread = isChatAdmin && messagesPerm.canDelete;

  const [selectedChat, setSelectedChat] = useState<ChatThreadResponse | null>(
    null
  );
  const [listFilter, setListFilter] = useState<ChatInboxFilter>('active');
  const [isUsersModalOpen, setIsUsersModalOpen] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search.trim(), 300);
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

  // A failed load settles like an empty one, so the panel leaves its skeleton.
  const isChatsLoading = isChatsQueryLoading && !isChatsError;
  const chats = useMemo(() => chatsPage?.items ?? [], [chatsPage?.items]);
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
  const conversationListState = useConversationListState({
    isLoading: isChatsQueryLoading,
    isError: isChatsError,
    count: peerInboxGroups.length
  });

  const [expandedGroupKeys, setExpandedGroupKeys] = useState<Set<string>>(
    () => new Set()
  );
  const [creatingSubchatForGroupKey, setCreatingSubchatForGroupKey] = useState<
    string | null
  >(null);
  const [pendingDeleteSubchat, setPendingDeleteSubchat] =
    useState<ChatThreadResponse | null>(null);
  const [pendingDeleteConversation, setPendingDeleteConversation] =
    useState<PeerInboxGroup | null>(null);
  const [isDeletingSubchat, setIsDeletingSubchat] = useState(false);
  const [isDeletingConversation, setIsDeletingConversation] = useState(false);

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
      writeLastOpenChat('admin', authUser.id, {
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

    const last = readLastOpenChat('admin', authUser?.id);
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

  const openNewChat = useCallback(() => {
    setIsUsersModalOpen(true);
  }, []);

  useSocketListener(
    CHAT_MESSAGE_SOCKET_EVENT,
    useCallback(() => {
      void queryClient.invalidateQueries({ queryKey: ['my-chats'] });
    }, [queryClient])
  );

  const handleChatSelect = useCallback(
    (chat: ChatThreadResponse) => {
      if (selectedChat?.id === chat.id) return;
      setSelectedChat(chat);
      markThreadReadInBackground(queryClient, chat.id, authUser?.id);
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
      markThreadReadInBackground(queryClient, resolved.id, authUser?.id);
    },
    [authUser?.id, chats, mergedInboxChats, queryClient, selectedChat]
  );

  const handleBackToList = useCallback(() => {
    const closing = selectedChat;
    didTryRestoreRef.current = true;
    clearLastOpenChat('admin', authUser?.id);
    setSelectedChat(null);
    if (closing?.id) {
      markThreadReadInBackground(queryClient, closing.id, authUser?.id);
    }
  }, [authUser?.id, queryClient, selectedChat]);

  const handleThreadDeleted = useCallback(() => {
    didTryRestoreRef.current = true;
    clearLastOpenChat('admin', authUser?.id);
    setSelectedChat(null);
    void queryClient.invalidateQueries({ queryKey: ['my-chats'] });
  }, [authUser?.id, queryClient]);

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

  const confirmDeleteSubchat = useCallback(async () => {
    if (!pendingDeleteSubchat?.id) return;
    const deletedId = pendingDeleteSubchat.id;
    const peerGroup = peerInboxGroups.find((g) =>
      groupContainsThreadId(g, deletedId)
    );
    const remainingSubchats =
      peerGroup?.subchats.filter((s) => s.id !== deletedId) ?? [];

    try {
      setIsDeletingSubchat(true);
      await chatApi.deleteThread(deletedId);
      await queryClient.invalidateQueries({ queryKey: ['my-chats'] });
      void queryClient.invalidateQueries({ queryKey: ['chat', 'subchats'] });
      showToast(t('messages.subchatDeleted'), 'SUCCESS');
      if (selectedChat?.id === deletedId) {
        if (remainingSubchats.length > 0) {
          await handleSelectPeerThread(remainingSubchats[0]!.id);
        } else {
          handleThreadDeleted();
        }
      }
      setPendingDeleteSubchat(null);
    } catch (error) {
      showToast(
        parseChatSendErrorMessage(
          error,
          t('messages.failedToDeleteChatThread')
        ),
        'ERROR'
      );
    } finally {
      setIsDeletingSubchat(false);
    }
  }, [
    handleThreadDeleted,
    handleSelectPeerThread,
    peerInboxGroups,
    pendingDeleteSubchat,
    queryClient,
    selectedChat?.id,
    t
  ]);

  const confirmDeleteConversation = useCallback(async () => {
    if (!pendingDeleteConversation) return;
    const refId = pendingDeleteConversation.headlineThread.id;
    try {
      setIsDeletingConversation(true);
      await chatApi.deletePeerConversation(refId);
      await queryClient.invalidateQueries({ queryKey: ['my-chats'] });
      void queryClient.invalidateQueries({ queryKey: ['chat', 'subchats'] });
      showToast(t('messages.conversationDeleted'), 'SUCCESS');
      if (
        selectedChat?.id &&
        groupContainsThreadId(pendingDeleteConversation, selectedChat.id)
      ) {
        handleThreadDeleted();
      }
      setPendingDeleteConversation(null);
    } catch (error) {
      showToast(
        parseChatSendErrorMessage(
          error,
          t('messages.failedToDeleteChatThread')
        ),
        'ERROR'
      );
    } finally {
      setIsDeletingConversation(false);
    }
  }, [
    handleThreadDeleted,
    pendingDeleteConversation,
    queryClient,
    selectedChat?.id,
    t
  ]);

  const handleThreadArchived = useCallback(() => {
    didTryRestoreRef.current = true;
    clearLastOpenChat('admin', authUser?.id);
    setSelectedChat(null);
    void queryClient.invalidateQueries({ queryKey: ['my-chats'] });
  }, [authUser?.id, queryClient]);

  const handleThreadRestored = useCallback(() => {
    didTryRestoreRef.current = true;
    clearLastOpenChat('admin', authUser?.id);
    setSelectedChat(null);
    setListFilter('active');
    void queryClient.invalidateQueries({ queryKey: ['my-chats'] });
  }, [authUser?.id, queryClient]);

  const rowActions = useConversationRowActions({
    onArchived: (_chat, archivedIds) => {
      if (selectedChat?.id && archivedIds.includes(selectedChat.id)) {
        didTryRestoreRef.current = true;
        clearLastOpenChat('admin', authUser?.id);
        setSelectedChat(null);
      }
    },
    onRestored: () => {
      didTryRestoreRef.current = true;
      clearLastOpenChat('admin', authUser?.id);
      setSelectedChat(null);
      setListFilter('active');
    },
    onDeleted: (chat) => {
      if (selectedChat?.id === chat.id) {
        didTryRestoreRef.current = true;
        clearLastOpenChat('admin', authUser?.id);
        setSelectedChat(null);
      }
    }
  });

  const handleOpenExistingChat = useCallback(
    async (threadId: string) => {
      setIsUsersModalOpen(false);
      didTryRestoreRef.current = true;
      pendingOpenChatIdRef.current = threadId;

      try {
        const found = await fetchMyChatThreadById(threadId);
        const nextChat =
          found?.chat ??
          ({
            id: threadId,
            threadType: 'Direct',
            participants: []
          } satisfies ChatThreadResponse);

        setSelectedChat(nextChat);
        if (found && found.listFilter !== listFilter) {
          setListFilter(found.listFilter);
        } else {
          pendingOpenChatIdRef.current = null;
        }

        markThreadReadInBackground(queryClient, threadId, authUser?.id);
      } catch {
        pendingOpenChatIdRef.current = null;
      }
    },
    [authUser?.id, listFilter, queryClient]
  );

  const handleChatCreated = useCallback(
    async ({ result, selectedUsers, conversationName }: ChatCreatedPayload) => {
      setIsUsersModalOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['my-chats'] });

      let nextChat: ChatThreadResponse | null = null;
      try {
        const refreshed = await chatApi.getMyChats({
          page: 1,
          limit: 50,
          archived: listFilter === 'archived'
        });
        nextChat =
          refreshed.items.find((thread) => thread.id === result.threadId) ??
          null;
      } catch {
        /* fallback below */
      }

      setSelectedChat(
        nextChat ??
          synthesizeNewChatThread(
            result,
            selectedUsers,
            conversationName,
            authUser
          )
      );
    },
    [authUser, listFilter, queryClient]
  );

  const showList = !isPhoneLayout || !selectedChat;
  const showThread = !isPhoneLayout || Boolean(selectedChat);

  const selectedHeading = selectedChat
    ? directParticipantName(selectedChat, authUser?.id)
    : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {showList && !isPhoneLayout && selectedHeading ? (
        <div className="mb-3 text-sm text-muted-foreground">
          {t('chat.viewingConversationWith')}{' '}
          <span className="font-semibold text-foreground">
            {selectedHeading}
          </span>
        </div>
      ) : null}

      <div
        className={clsx(
          'flex min-h-0 flex-1 overflow-hidden bg-card',
          chatInteractiveSurfaceClassName,
          isPhoneLayout
            ? 'flex-col rounded-none border-0'
            : 'flex-row rounded-lg border border-border'
        )}
      >
        {showList && (
          <aside
            className={clsx(
              'flex min-h-0 min-w-0 flex-col overflow-x-hidden border-border',
              isPhoneLayout
                ? 'w-full flex-1'
                : 'w-[min(100%,320px)] shrink-0 border-r xl:w-[360px]'
            )}
          >
            <div className="relative z-10 flex shrink-0 flex-col gap-2.5 border-b border-border bg-card px-4 py-3.5">
              <ChatInboxFilterTabs
                value={listFilter}
                onChange={setListFilter}
              />
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-foreground">
                  {isPhoneLayout
                    ? t('chat.chatTitle')
                    : t('chat.conversationsTitle')}
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSearchToggle}
                    className={dspMessagesTokens.conversationSearchToggle}
                    aria-label={
                      showSearch
                        ? t('chat.closeSearchAria')
                        : t('chat.searchConversationsAria')
                    }
                    aria-expanded={showSearch}
                  >
                    <Icon
                      name={showSearch ? 'close' : 'search'}
                      className="icon-wrapper h-4 w-4 text-muted-foreground"
                    />
                  </button>
                  {isPhoneLayout &&
                  messagesPerm.canCreate &&
                  listFilter === 'active' ? (
                    <button
                      type="button"
                      onClick={openNewChat}
                      className={dspMessagesTokens.conversationSearchToggle}
                      aria-label={t('chat.newChatAria')}
                    >
                      <Icon
                        name="pencilLine"
                        className="icon-wrapper h-4 w-4 text-muted-foreground"
                      />
                    </button>
                  ) : null}
                </div>
              </div>
              {!isPhoneLayout &&
              messagesPerm.canCreate &&
              listFilter === 'active' ? (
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
                  onClick={openNewChat}
                  className="w-full cursor-pointer rounded-md! border-border! text-sm"
                  parentClassName="w-full"
                />
              ) : null}
              {!isChatsLoading && inboxTotal > 0 ? (
                <p className="text-[11px] leading-normal text-muted-foreground">
                  {t('chat.showingConversations', {
                    count: peerInboxGroups.length,
                    total: inboxTotal
                  })}
                </p>
              ) : null}
            </div>

            {showSearch ? (
              <div className="shrink-0 border-b border-border px-4 py-2.5">
                <input
                  ref={searchInputRef}
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('chat.searchConversations')}
                  className="w-full cursor-text rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-border focus:outline-none focus:ring-1 focus:ring-dsp-cta/40"
                />
              </div>
            ) : null}

            <div
              className={clsx(
                'relative min-h-0 flex-1 overflow-y-auto px-2 pt-3',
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
                  {messagesPerm.canCreate && listFilter === 'active' ? (
                    <button
                      type="button"
                      onClick={openNewChat}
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
                    canCreateSubchat={
                      messagesPerm.canCreate && listFilter === 'active'
                    }
                    canDeleteThread={canDeleteThread}
                    isCreatingSubchat={creatingSubchatForGroupKey === group.key}
                    isActionLoading={
                      rowActions.rowActionChatId === group.headlineThread.id
                    }
                    onSelectThread={(thread) => void handleChatSelect(thread)}
                    onCreateSubchat={(title) =>
                      handleCreateSubchatForGroup(group, title)
                    }
                    onDeleteSubchat={setPendingDeleteSubchat}
                    onDeleteConversation={setPendingDeleteConversation}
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
                canDeleteThread={canDeleteThread}
                canManageParticipants={isChatAdmin && messagesPerm.canCreate}
                onClose={() => void handleBackToList()}
                onThreadDeleted={handleThreadDeleted}
                onThreadArchived={handleThreadArchived}
                onThreadRestored={handleThreadRestored}
                onParticipantsChanged={() => void refreshSelectedChat()}
                chat={selectedChat}
                inboxThreads={chats}
                onSelectThread={(threadId) => {
                  void handleSelectPeerThread(threadId);
                }}
                canCreatePeerThread={messagesPerm.canCreate}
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
                {messagesPerm.canCreate && listFilter === 'active' ? (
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
                    onClick={openNewChat}
                    className="rounded-md! border-border!"
                  />
                ) : null}
              </div>
            )}
          </div>
        ) : null}
      </div>

      <UsersModal
        isOpen={isUsersModalOpen}
        onClose={() => setIsUsersModalOpen(false)}
        onChatCreated={handleChatCreated}
        onOpenExistingChat={(threadId) => {
          void handleOpenExistingChat(threadId);
        }}
      />

      <ConversationRowActionModals rowActions={rowActions} showDelete={false} />

      <ConfirmationModal
        isOpen={pendingDeleteSubchat !== null}
        onClose={() => setPendingDeleteSubchat(null)}
        onConfirm={() => void confirmDeleteSubchat()}
        title={t('modals.deleteSubchatTitle')}
        description={t('modals.deleteSubchatDescription', {
          name:
            pendingDeleteSubchat?.title?.trim() || t('chat.newSubchatUntitled')
        })}
        confirmButtonText={t('common:buttons.delete')}
        cancelButtonText={t('modals.cancel')}
        confirmButtonVariant="danger"
        iconName="delete"
        isLoading={isDeletingSubchat}
      />

      <ConfirmationModal
        isOpen={pendingDeleteConversation !== null}
        onClose={() => setPendingDeleteConversation(null)}
        onConfirm={() => void confirmDeleteConversation()}
        title={t('modals.deleteConversationTitle')}
        description={t('modals.deleteConversationFullDescription')}
        confirmButtonText={t('modals.deleteConversationConfirm')}
        cancelButtonText={t('modals.cancel')}
        confirmButtonVariant="danger"
        iconName="delete"
        isLoading={isDeletingConversation}
      />
    </div>
  );
};

export default AdminChatScreen;
