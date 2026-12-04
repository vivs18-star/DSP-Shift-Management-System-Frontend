import React, { useMemo, useState } from 'react';

import { showToast } from '@helper/index';
import usePermission from '@hooks/usePermission';
import ConfirmationModal from '@lib/Common/ConfirmationModal';
import Icon from '@lib/Common/Icon';
import Tooltip from '@lib/Common/Tooltip';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import { useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { chatApi, type ChatThreadResponse } from '@/api/chat';
import {
  getIntlLocale,
  normalizePreferredLanguage
} from '@/constants/preferredLanguage';
import { formatTime12Hour } from '@/helper/dateUtils';

import { actionCenterTokens } from '../utils/actionCenterTokens';
import { parseChatSendErrorMessage } from '../utils/chatAttachmentRules';
import { isChatAdminRole } from '../utils/chatCapabilities';
import {
  directParticipantName,
  directParticipantRole,
  hasUnreadInboundMessage,
  isRoomThread,
  resolveChatListHeading
} from '../utils/chatParticipants';

import ChatDetailPage from './ChatDetailPage';

interface ChatMessageCardProps {
  chat: ChatThreadResponse;
  onChatClick?: (chat: ChatThreadResponse) => void;
  /** `list` = flat row inside divided lists (dashboard / message tab). */
  variant?: 'list' | 'card';
}

function formatTimeLabel(
  dateString: string | undefined,
  locale: string
): string {
  if (!dateString) return '';
  void locale;
  return formatTime12Hour(dateString);
}

const messageCardIconActionClassName =
  'inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border bg-card transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50';

const messageCardTooltipClassName =
  'rounded-md bg-primarybtn px-2 py-1 text-xs text-white shadow-lg';

type MessageCardIconActionProps = {
  label: string;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
};

function MessageCardIconAction({
  label,
  onClick,
  disabled = false,
  className,
  children
}: MessageCardIconActionProps) {
  return (
    <Tooltip
      placement="top"
      interactive={false}
      delay={[200, 0]}
      className={messageCardTooltipClassName}
      content={<span>{label}</span>}
    >
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
        className={clsx(messageCardIconActionClassName, className)}
      >
        {children}
      </button>
    </Tooltip>
  );
}

function MessageCardActions({
  onView,
  onArchive,
  onDelete,
  isArchiving,
  canDelete
}: {
  onView: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onArchive: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onDelete: (e: React.MouseEvent<HTMLButtonElement>) => void;
  isArchiving: boolean;
  canDelete: boolean;
}) {
  const { t } = useTranslation(['actionCenter', 'common']);

  return (
    <div className="flex items-center gap-1.5">
      <MessageCardIconAction
        label={t('messageCard.viewMessage')}
        onClick={onView}
        className="text-success700"
      >
        <Icon
          name="eye"
          strokeWidth="2"
          className="icon-wrapper size-3.5 stroke-success700"
        />
      </MessageCardIconAction>
      <MessageCardIconAction
        label={t('modals.archive')}
        onClick={onArchive}
        disabled={isArchiving}
        className="text-success700"
      >
        <Icon name="archive" className="size-3.5" />
      </MessageCardIconAction>
      {canDelete ? (
        <MessageCardIconAction
          label={t('common:buttons.delete')}
          onClick={onDelete}
          className="text-error600 hover:bg-red-50 dark:hover:bg-red-950/20"
        >
          <Icon name="delete" className="size-3.5 text-red" />
        </MessageCardIconAction>
      ) : null}
    </div>
  );
}

const ChatMessageCard: React.FC<ChatMessageCardProps> = ({
  chat,
  onChatClick,
  variant = 'list'
}) => {
  const { t, i18n } = useTranslation(['actionCenter', 'common']);
  const intlLocale = getIntlLocale(
    normalizePreferredLanguage(i18n.resolvedLanguage ?? i18n.language)
  );
  const authUser = useAppSelector(currentUser);
  const messagesPerm = usePermission('MESSAGES');
  const canDeleteThread =
    isChatAdminRole(authUser?.role?.slug) && messagesPerm.canDelete;
  const [isDetailPageOpen, setIsDetailPageOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [archiveModalOpen, setArchiveModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const queryClient = useQueryClient();

  const heading = useMemo(
    () => resolveChatListHeading(chat, authUser?.id || undefined),
    [chat, authUser?.id]
  );

  const participantRoleDisplay = useMemo(() => {
    if (isRoomThread(chat.threadType)) {
      return t('messageCard.group');
    }
    return directParticipantRole(chat, authUser?.id || undefined);
  }, [authUser?.id, chat, t]);

  const participantNameDisplay = useMemo(() => {
    if (isRoomThread(chat.threadType)) {
      const title = (chat.title ?? '').trim();
      return title || t('messageCard.groupChat');
    }
    return directParticipantName(chat, authUser?.id || undefined);
  }, [authUser?.id, chat, t]);

  const preview =
    chat.lastMessagePreview?.trim() ||
    chat.message?.trim() ||
    t('empty.noMessagesYet');

  const timeSource =
    chat.lastMessageAt || chat.updatedAt || chat.createdAt || '';

  const isUnread = hasUnreadInboundMessage(chat, authUser?.id);

  const handleOpenChat = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onChatClick) {
      onChatClick(chat);
    } else {
      setIsDetailPageOpen(true);
    }
  };

  const handleDeleteChat = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setDeleteModalOpen(true);
  };

  const handleArchiveChat = (e: React.MouseEvent) => {
    e.stopPropagation();
    setArchiveModalOpen(true);
  };

  const confirmArchiveChat = async () => {
    try {
      setIsArchiving(true);
      await chatApi.archiveThread(chat.id);
      await queryClient.invalidateQueries({ queryKey: ['my-chats'] });
      showToast(t('toast.conversationArchived'), 'SUCCESS');
      setArchiveModalOpen(false);
    } catch (error) {
      showToast(
        parseChatSendErrorMessage(
          error,
          t('toast.failedToArchiveConversation')
        ),
        'ERROR'
      );
    } finally {
      setIsArchiving(false);
    }
  };

  const confirmDeleteChat = async () => {
    try {
      setIsDeleting(true);
      await chatApi.deleteThread(chat.id);
      await queryClient.invalidateQueries({ queryKey: ['my-chats'] });
      void queryClient.invalidateQueries({ queryKey: ['chat', 'direct-with'] });
      showToast(t('toast.chatThreadDeleted'), 'SUCCESS');
      setDeleteModalOpen(false);
    } catch {
      showToast(t('toast.failedToDeleteChatThreadRetry'), 'ERROR');
    } finally {
      setIsDeleting(false);
    }
  };

  if (isDetailPageOpen) {
    return (
      <ChatDetailPage
        isOpen={isDetailPageOpen}
        onClose={() => setIsDetailPageOpen(false)}
        chat={chat}
      />
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleOpenChat}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleOpenChat(e as unknown as React.MouseEvent);
        }
      }}
      className={clsx(
        'group cursor-pointer transition-colors',
        variant === 'list'
          ? 'p-4 hover:bg-muted/50'
          : clsx(
              actionCenterTokens.itemCard,
              'rounded-[8px] border border-mediumDarkBorder p-4 dark:border-transparent dark:bg-base400'
            )
      )}
    >
      {variant === 'list' ? (
        <div className="flex items-start gap-3">
          <div className="mt-0.5 shrink-0">
            <Icon
              name="messagecheck"
              className="icon-wrapper h-4 w-4 stroke-success700 text-success700"
              aria-hidden
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                {t('messageCard.badge')}
              </span>
              {isUnread ? (
                <span className="rounded bg-purple-100 px-2 py-0.5 text-xs font-medium text-purple-700 dark:bg-purple-950/40 dark:text-purple-300">
                  {t('filters.unread')}
                </span>
              ) : null}
            </div>

            <h4 className="mb-1 line-clamp-1 text-sm font-medium text-foreground">
              {heading}
            </h4>

            <p className="mb-2 line-clamp-2 text-xs text-muted-foreground">
              {preview}
            </p>

            <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <div className="flex items-center gap-1">
                <Icon name="users" className="icon-wrapper h-3 w-3" />
                <span>
                  {participantRoleDisplay}: {participantNameDisplay}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <Icon name="clock" className="icon-wrapper h-3 w-3" />
                <span>{formatTimeLabel(timeSource, intlLocale)}</span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-end justify-between gap-2 self-stretch">
            <MessageCardActions
              onView={handleOpenChat}
              onArchive={handleArchiveChat}
              onDelete={handleDeleteChat}
              isArchiving={isArchiving}
              canDelete={canDeleteThread}
            />
            <Icon
              name="nextarrow"
              className="icon-wrapper h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground"
            />
          </div>
        </div>
      ) : (
        <div className="flex items-start justify-between gap-3 sm:gap-4">
          <div className="min-w-0 flex-1">
            <div className="mb-2 inline-flex items-center gap-3">
              <div
                className={clsx(
                  actionCenterTokens.itemCardIconTile,
                  'bg-success/10'
                )}
              >
                <Icon
                  name="messagecheck"
                  className={clsx(
                    actionCenterTokens.itemCardIcon,
                    'stroke-success700'
                  )}
                />
              </div>
              <span className="inline-flex h-[18px] items-center rounded-md bg-success700/10 px-2.5 text-[10px] font-medium text-success700">
                {t('messageCard.badge')}
              </span>
            </div>

            <p className="mb-1 truncate text-[12px] font-semibold text-grey500">
              {heading}
            </p>

            <p className="line-clamp-2 text-[10px] leading-snug text-grey500">
              {preview}
            </p>

            <div className="mt-2 flex flex-wrap items-center gap-[10px]">
              <span className="inline-flex items-center gap-1 text-[10px] text-grey500">
                <Icon name="userRound" className="size-[14px] stroke-grey500" />
                <span className="inline-block">
                  {participantRoleDisplay}: {participantNameDisplay}
                </span>
              </span>
              {isUnread ? (
                <span className="inline-block text-[10px] text-purple-500">
                  {t('filters.unread')}
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <div className="flex items-center text-[10px] text-grey500">
              <span className="whitespace-nowrap">
                {formatTimeLabel(timeSource, intlLocale)}
              </span>
              <Icon
                name="chevronDown"
                strokeWidth="2"
                className="ml-0.75 size-[14px] -rotate-90 stroke-grey500"
              />
            </div>

            <MessageCardActions
              onView={handleOpenChat}
              onArchive={handleArchiveChat}
              onDelete={handleDeleteChat}
              isArchiving={isArchiving}
              canDelete={canDeleteThread}
            />
          </div>
        </div>
      )}

      <ConfirmationModal
        isOpen={archiveModalOpen}
        onClose={() => setArchiveModalOpen(false)}
        onConfirm={() => void confirmArchiveChat()}
        title={t('modals.archiveConversationTitle')}
        description={t('modals.archiveConversationDescription')}
        confirmButtonText={t('modals.archive')}
        cancelButtonText={t('modals.cancel')}
        iconName="archive"
        confirmButtonVariant="filled"
        isLoading={isArchiving}
      />

      <ConfirmationModal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={confirmDeleteChat}
        title={t('modals.deleteChatThreadTitle')}
        description={t('modals.deleteChatThreadDescription')}
        confirmButtonText={t('common:buttons.delete')}
        cancelButtonText={t('modals.cancel')}
        confirmButtonVariant="danger"
        iconName="delete"
        isLoading={isDeleting}
      />
    </div>
  );
};

export default ChatMessageCard;
