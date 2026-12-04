import {
  directParticipantName,
  getChatListAvatarNames,
  hasUnreadInboundMessage
} from '@features/admin/ActionCenter/utils/chatParticipants';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import type { ChatThreadResponse } from '@/api/chat';
import { formatTime12Hour } from '@/helper/dateUtils';

import { dspMessagesTokens } from '../utils/dspMessagesTokens';

import DspChatAvatar from './DspChatAvatar';

type DspConversationRowProps = {
  chat: ChatThreadResponse;
  currentUserId?: string;
  isActive: boolean;
  listFilter?: 'active' | 'archived';
  canDeleteThread?: boolean;
  isActionLoading?: boolean;
  onClick: () => void;
  onArchive?: (chat: ChatThreadResponse) => void;
  onRestore?: (chat: ChatThreadResponse) => void;
  onDelete?: (chat: ChatThreadResponse) => void;
};

const formatListTime = (dateString?: string | null, locale?: string) => {
  if (!dateString) return '';
  void locale;
  return formatTime12Hour(dateString);
};

const DspConversationRow = ({
  chat,
  currentUserId,
  isActive,
  listFilter = 'active',
  canDeleteThread = false,
  isActionLoading = false,
  onClick,
  onArchive,
  onRestore,
  onDelete
}: DspConversationRowProps) => {
  const { t, i18n } = useTranslation(['dsp', 'actionCenter']);
  const name = directParticipantName(chat, currentUserId);
  const avatarNames = getChatListAvatarNames(chat, currentUserId);
  const preview =
    chat.lastMessagePreview?.trim() ||
    chat.message?.trim() ||
    t('actionCenter:empty.noMessagesYet');
  const time = formatListTime(
    chat.lastMessageAt || chat.updatedAt || chat.createdAt,
    i18n.language
  );
  const isUnread = hasUnreadInboundMessage(chat, currentUserId);
  const showArchive = listFilter === 'active' && Boolean(onArchive);
  const showRestore = listFilter === 'archived' && Boolean(onRestore);
  const showDelete = canDeleteThread && Boolean(onDelete);
  const showActions = showArchive || showRestore || showDelete;

  return (
    <div
      onClick={onClick}
      className={clsx(
        'group flex items-center rounded-xl w-full max-w-full cursor-pointer gap-3 px-3 py-3.5 text-left transition-colors mb-[7px] last:mb-0 hover:grey200',
        isActive
          ? dspMessagesTokens.conversationRowActive
          : dspMessagesTokens.conversationRowIdle
      )}
    >
      <button
        type="button"
        onClick={onClick}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
      >
        <DspChatAvatar
          firstName={avatarNames?.firstName ?? name}
          lastName={avatarNames?.lastName ?? ''}
          variant="counterparty"
          size="sm"
          className="border border-mediumDarkBorder text-[12px]"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1">
            <p
              className={clsx(
                'truncate text-sm text-grey500',
                isUnread ? 'font-semibold' : 'font-semibold'
              )}
            >
              {name}
            </p>
            <span className="shrink-0 text-[10px] text-grey500">{time}</span>
          </div>
          <div className="mt-0.5 flex items-center justify-between gap-1">
            <p
              className={clsx(
                'truncate text-[10px]',
                isUnread
                  ? 'text-grey400 dark:text-[#ffffff] dark:opacity-80'
                  : 'text-grey400 dark:text-[#ffffff] dark:opacity-60'
              )}
            >
              {preview}
            </p>
          </div>
          {isUnread ? (
            <span className="inline-flex items-center justify-center h-[18px] min-w-[18px] p-[1px] pt-[3px] pr-[2px] rounded-[100px] text-[9px] leading-[9px] bg-dsp-cta text-on-brand shrink-0">
              01
            </span>
          ) : null}
        </div>
      </button>

      {showActions ? (
        <div
          className={clsx(
            'mr-1 flex shrink-0 items-center gap-0.5',
            'opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100',
            isActionLoading && 'pointer-events-none opacity-50'
          )}
        >
          {showArchive ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onArchive?.(chat);
              }}
              disabled={isActionLoading}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label={t('actionCenter:modals.archiveConversationTitle')}
            >
              <Icon
                name="archive"
                className="icon-wrapper h-4 w-4 text-muted-foreground"
              />
            </button>
          ) : null}
          {showRestore ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRestore?.(chat);
              }}
              disabled={isActionLoading}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-dsp-link transition-colors hover:bg-muted"
              aria-label={t('actionCenter:modals.restoreConversationTitle')}
            >
              <Icon name="reset" className="h-4 w-4" />
            </button>
          ) : null}
          {showDelete ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete?.(chat);
              }}
              disabled={isActionLoading}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-red transition-colors hover:bg-red-50 dark:hover:bg-red-950/20"
              aria-label={t('actionCenter:modals.deleteChatThreadTitle')}
            >
              <Icon name="delete" className="h-4 w-4 text-red" />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};

export default DspConversationRow;
