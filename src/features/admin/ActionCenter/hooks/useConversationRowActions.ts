import { useCallback, useState } from 'react';

import { parseChatSendErrorMessage } from '@features/admin/ActionCenter/utils/chatAttachmentRules';
import { showToast } from '@helper/index';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { chatApi, type ChatThreadResponse } from '@/api/chat';

type UseConversationRowActionsOptions = {
  onArchived?: (chat: ChatThreadResponse, archivedIds: string[]) => void;
  onRestored?: (chat: ChatThreadResponse) => void;
  onDeleted?: (chat: ChatThreadResponse) => void;
};

export function useConversationRowActions({
  onArchived,
  onRestored,
  onDeleted
}: UseConversationRowActionsOptions) {
  const { t } = useTranslation('actionCenter');
  const queryClient = useQueryClient();
  const [rowActionChatId, setRowActionChatId] = useState<string | null>(null);
  const [chatPendingArchive, setChatPendingArchive] =
    useState<ChatThreadResponse | null>(null);
  const [chatPendingRestore, setChatPendingRestore] =
    useState<ChatThreadResponse | null>(null);
  const [chatPendingDelete, setChatPendingDelete] =
    useState<ChatThreadResponse | null>(null);
  const [pendingArchiveIds, setPendingArchiveIds] = useState<string[]>([]);
  const [pendingRestoreIds, setPendingRestoreIds] = useState<string[]>([]);
  const [isArchiving, setIsArchiving] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  /** Pass `threads` to archive several sub-chats (e.g. a whole peer conversation) at once. */
  const handleRowArchiveRequest = useCallback(
    (chat: ChatThreadResponse, threads?: ChatThreadResponse[]) => {
      setChatPendingArchive(chat);
      setPendingArchiveIds(
        threads?.length ? threads.map((thread) => thread.id) : [chat.id]
      );
    },
    []
  );

  const cancelRowArchive = useCallback(() => {
    setChatPendingArchive(null);
    setPendingArchiveIds([]);
  }, []);

  const confirmRowArchive = useCallback(async () => {
    if (!chatPendingArchive?.id) return;
    const ids = pendingArchiveIds.length
      ? pendingArchiveIds
      : [chatPendingArchive.id];

    try {
      setIsArchiving(true);
      setRowActionChatId(chatPendingArchive.id);
      await Promise.all(ids.map((id) => chatApi.archiveThread(id)));
      await queryClient.invalidateQueries({ queryKey: ['my-chats'] });
      showToast(t('messages.conversationArchived'), 'SUCCESS');
      onArchived?.(chatPendingArchive, ids);
      setChatPendingArchive(null);
      setPendingArchiveIds([]);
    } catch (error) {
      showToast(
        parseChatSendErrorMessage(
          error,
          t('messages.failedToArchiveConversation')
        ),
        'ERROR'
      );
    } finally {
      setIsArchiving(false);
      setRowActionChatId(null);
    }
  }, [chatPendingArchive, onArchived, pendingArchiveIds, queryClient, t]);

  const handleRowRestoreRequest = useCallback(
    (chat: ChatThreadResponse, threads?: ChatThreadResponse[]) => {
      setChatPendingRestore(chat);
      setPendingRestoreIds(
        threads?.length ? threads.map((thread) => thread.id) : [chat.id]
      );
    },
    []
  );

  const cancelRowRestore = useCallback(() => {
    setChatPendingRestore(null);
    setPendingRestoreIds([]);
  }, []);

  const confirmRowRestore = useCallback(async () => {
    if (!chatPendingRestore?.id) return;
    const ids = pendingRestoreIds.length
      ? pendingRestoreIds
      : [chatPendingRestore.id];

    try {
      setIsRestoring(true);
      setRowActionChatId(chatPendingRestore.id);
      await Promise.all(ids.map((id) => chatApi.unarchiveThread(id)));
      await queryClient.invalidateQueries({ queryKey: ['my-chats'] });
      showToast(t('messages.conversationRestored'), 'SUCCESS');
      onRestored?.(chatPendingRestore);
      setChatPendingRestore(null);
      setPendingRestoreIds([]);
    } catch (error) {
      showToast(
        parseChatSendErrorMessage(
          error,
          t('messages.failedToRestoreConversation')
        ),
        'ERROR'
      );
    } finally {
      setIsRestoring(false);
      setRowActionChatId(null);
    }
  }, [chatPendingRestore, onRestored, pendingRestoreIds, queryClient, t]);

  const handleRowDeleteRequest = useCallback((chat: ChatThreadResponse) => {
    setChatPendingDelete(chat);
  }, []);

  const cancelRowDelete = useCallback(() => {
    setChatPendingDelete(null);
  }, []);

  const confirmRowDelete = useCallback(async () => {
    if (!chatPendingDelete?.id) return;

    try {
      setIsDeleting(true);
      await chatApi.deleteThread(chatPendingDelete.id);
      await queryClient.invalidateQueries({ queryKey: ['my-chats'] });
      void queryClient.invalidateQueries({ queryKey: ['chat', 'direct-with'] });
      showToast(t('messages.chatThreadDeleted'), 'SUCCESS');
      onDeleted?.(chatPendingDelete);
      setChatPendingDelete(null);
    } catch (error) {
      showToast(
        parseChatSendErrorMessage(
          error,
          t('messages.failedToDeleteChatThread')
        ),
        'ERROR'
      );
    } finally {
      setIsDeleting(false);
    }
  }, [chatPendingDelete, onDeleted, queryClient, t]);

  return {
    rowActionChatId,
    chatPendingArchive,
    chatPendingRestore,
    chatPendingDelete,
    isArchiving,
    isRestoring,
    isDeleting,
    handleRowArchiveRequest,
    cancelRowArchive,
    confirmRowArchive,
    handleRowRestoreRequest,
    cancelRowRestore,
    confirmRowRestore,
    handleRowDeleteRequest,
    cancelRowDelete,
    confirmRowDelete
  };
}

export type ConversationRowActions = ReturnType<
  typeof useConversationRowActions
>;
