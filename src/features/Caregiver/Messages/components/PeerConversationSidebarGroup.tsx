import {
  directParticipantName,
  directParticipantRole,
  getChatListAvatarNames,
  getUnreadMessageCount,
  isGroupLikeThread
} from '@features/admin/ActionCenter/utils/chatParticipants';
import { directThreadTabLabel } from '@features/admin/ActionCenter/utils/chatPeerInbox';
import {
  countUnreadSubchats,
  type PeerInboxGroup
} from '@features/admin/ActionCenter/utils/chatPeerInboxGroups';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { ChatThreadResponse } from '@/api/chat';
import { formatTime12Hour } from '@/helper/dateUtils';

import { dspMessagesTokens } from '../utils/dspMessagesTokens';

import DspChatAvatar from './DspChatAvatar';

type PeerConversationSidebarGroupProps = {
  group: PeerInboxGroup;
  currentUserId?: string;
  selectedThreadId: string | null;
  isExpanded: boolean;
  onToggleExpand: () => void;
  listFilter?: 'active' | 'archived';
  canCreateSubchat?: boolean;
  canDeleteThread?: boolean;
  isCreatingSubchat?: boolean;
  isActionLoading?: boolean;
  onSelectThread: (thread: ChatThreadResponse) => void;
  onCreateSubchat: (title: string) => void | Promise<void>;
  onDeleteSubchat?: (thread: ChatThreadResponse) => void;
  onDeleteConversation?: (group: PeerInboxGroup) => void;
  onArchive?: (
    thread: ChatThreadResponse,
    threads?: ChatThreadResponse[]
  ) => void;
  onRestore?: (
    thread: ChatThreadResponse,
    threads?: ChatThreadResponse[]
  ) => void;
};

type RowHoverActionsProps = {
  groupClassName: 'group-hover/parent' | 'group-hover/sub';
  showArchive: boolean;
  showRestore: boolean;
  showDelete: boolean;
  disabled: boolean;
  size: 'sm' | 'md';
  archiveLabel: string;
  restoreLabel: string;
  deleteLabel: string;
  onArchive: () => void;
  onRestore: () => void;
  onDelete: () => void;
};

/** Archive / restore / delete icons revealed on row hover (replaces time + unread). */
function RowHoverActions({
  groupClassName,
  showArchive,
  showRestore,
  showDelete,
  disabled,
  size,
  archiveLabel,
  restoreLabel,
  deleteLabel,
  onArchive,
  onRestore,
  onDelete
}: RowHoverActionsProps) {
  const buttonClass = clsx(
    'inline-flex cursor-pointer items-center justify-center rounded-md transition-colors disabled:cursor-not-allowed disabled:opacity-50',
    size === 'sm' ? 'h-6 w-6' : 'h-7 w-7'
  );
  const iconClass = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';

  return (
    <div
      className={clsx(
        'hidden items-center gap-0.5',
        groupClassName === 'group-hover/parent'
          ? 'group-hover/parent:flex group-focus-within/parent:flex'
          : 'group-hover/sub:flex group-focus-within/sub:flex'
      )}
    >
      {showArchive ? (
        <button
          type="button"
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation();
            onArchive();
          }}
          className={clsx(buttonClass, 'text-muted-foreground hover:bg-muted')}
          aria-label={archiveLabel}
          title={archiveLabel}
        >
          <Icon name="archive" className={iconClass} />
        </button>
      ) : null}
      {showRestore ? (
        <button
          type="button"
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation();
            onRestore();
          }}
          className={clsx(buttonClass, 'text-dsp-link hover:bg-muted')}
          aria-label={restoreLabel}
          title={restoreLabel}
        >
          <Icon name="reset" className={iconClass} />
        </button>
      ) : null}
      {showDelete ? (
        <button
          type="button"
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className={clsx(
            buttonClass,
            'text-red hover:bg-red-50 dark:hover:bg-red-950/20'
          )}
          aria-label={deleteLabel}
          title={deleteLabel}
        >
          <Icon name="delete" className={clsx(iconClass, 'text-red')} />
        </button>
      ) : null}
    </div>
  );
}

const formatListTime = (dateString?: string | null) => {
  if (!dateString) return '';
  return formatTime12Hour(dateString);
};

/** Sub-chats shown before "Load more"; list area height matches this count. */
const SUBCHAT_LIST_PAGE_SIZE = 3;
/** Cap list height (~3 sub-chat cards); grows with content when fewer. */
const SUBCHAT_LIST_MAX_HEIGHT_CLASS = 'max-h-[228px]';

function UnreadBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  const label = count > 99 ? '99+' : String(count).padStart(count < 10 ? 2 : 0, '0');
  return (
    <span className="inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-dsp-cta px-1 pt-0.5 text-[9px] leading-[9px] text-on-brand">
      {label}
    </span>
  );
}

const PeerConversationSidebarGroup = ({
  group,
  currentUserId,
  selectedThreadId,
  isExpanded,
  onToggleExpand,
  listFilter = 'active',
  canCreateSubchat = false,
  canDeleteThread = false,
  isCreatingSubchat = false,
  isActionLoading = false,
  onSelectThread,
  onCreateSubchat,
  onDeleteSubchat,
  onDeleteConversation,
  onArchive,
  onRestore
}: PeerConversationSidebarGroupProps) => {
  const { t } = useTranslation(['actionCenter', 'dsp']);
  const headline = group.headlineThread;
  const name = directParticipantName(headline, currentUserId);
  const roleLabel = directParticipantRole(headline, currentUserId);
  const avatarNames = getChatListAvatarNames(headline, currentUserId);
  const isGroup = isGroupLikeThread(headline);
  const displayName = isGroup
    ? headline.title?.trim() || t('actionCenter:messageCard.groupChat')
    : roleLabel
      ? `${name} (${roleLabel})`
      : name;

  const unreadTotal = countUnreadSubchats(group.subchats, currentUserId);
  const isGroupActive = group.subchats.some((s) => s.id === selectedThreadId);
  const parentTime = formatListTime(
    headline.lastMessageAt || headline.updatedAt || headline.createdAt
  );

  const [newSubchatName, setNewSubchatName] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [visibleSubchatLimit, setVisibleSubchatLimit] = useState(
    SUBCHAT_LIST_PAGE_SIZE
  );

  useEffect(() => {
    if (!isExpanded) {
      setVisibleSubchatLimit(SUBCHAT_LIST_PAGE_SIZE);
    }
  }, [isExpanded, group.key]);

  useEffect(() => {
    if (!isExpanded || !selectedThreadId) return;
    const index = group.subchats.findIndex((s) => s.id === selectedThreadId);
    if (index < 0) return;
    if (index >= visibleSubchatLimit) {
      setVisibleSubchatLimit(
        Math.min(
          group.subchats.length,
          Math.ceil((index + 1) / SUBCHAT_LIST_PAGE_SIZE) *
            SUBCHAT_LIST_PAGE_SIZE
        )
      );
    }
  }, [
    group.subchats,
    isExpanded,
    selectedThreadId,
    visibleSubchatLimit
  ]);

  const visibleSubchats = useMemo(
    () => group.subchats.slice(0, visibleSubchatLimit),
    [group.subchats, visibleSubchatLimit]
  );

  const hasMoreSubchats = group.subchats.length > visibleSubchatLimit;
  const remainingSubchatCount = group.subchats.length - visibleSubchatLimit;

  const subchatCountLabel = t('actionCenter:chat.subchatCountLabel', {
    count: group.subchats.length
  });

  const sortedSubchatsForLabel = useMemo(
    () =>
      [...group.subchats].sort((a, b) => {
        const ta = Date.parse(a.createdAt ?? '') || 0;
        const tb = Date.parse(b.createdAt ?? '') || 0;
        return ta - tb;
      }),
    [group.subchats]
  );

  const subchatTitle = (thread: ChatThreadResponse, index: number) =>
    directThreadTabLabel(
      thread,
      index,
      (number) => t('actionCenter:chat.conversationTabNumber', { number }),
      t('actionCenter:chat.newSubchatUntitled')
    );

  const handleCreate = async () => {
    const trimmed = newSubchatName.trim();
    if (!trimmed) {
      setCreateError(t('actionCenter:chat.subchatNameRequired'));
      return;
    }
    const duplicate = group.subchats.some(
      (s) => (s.title?.trim() ?? '').toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      setCreateError(
        t('actionCenter:chat.subchatNameDuplicate', { name: trimmed })
      );
      return;
    }
    setCreateError(null);
    await onCreateSubchat(trimmed);
    setNewSubchatName('');
  };

  const showArchive = listFilter === 'active' && Boolean(onArchive);
  const showRestore = listFilter === 'archived' && Boolean(onRestore);
  const showDelete = canDeleteThread && Boolean(onDeleteSubchat);
  const showDeleteConversation =
    canDeleteThread && Boolean(onDeleteConversation);
  const hasParentActions =
    showArchive || showRestore || showDeleteConversation;
  const hasSubchatActions = showArchive || showRestore || showDelete;

  return (
    <div className="mb-2 last:mb-0">
      <div
        className={clsx(
          'group/parent flex items-start gap-2 rounded-xl px-2 py-2 transition-colors',
          isGroupActive && !isExpanded
            ? dspMessagesTokens.conversationRowActive
            : dspMessagesTokens.conversationRowIdle
        )}
      >
        <button
          type="button"
          onClick={onToggleExpand}
          className="mt-2 inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
          aria-expanded={isExpanded}
          aria-label={
            isExpanded
              ? t('actionCenter:chat.collapseSubchatsAria')
              : t('actionCenter:chat.expandSubchatsAria')
          }
        >
          <Icon
            name="chevronRight"
            className={clsx(
              'h-3.5 w-3.5 transition-transform',
              isExpanded && 'rotate-90'
            )}
          />
        </button>

        <div className="flex min-w-0 flex-1 items-start gap-3">
          <button
            type="button"
            onClick={() => {
              if (!isExpanded) onToggleExpand();
              onSelectThread(
                group.subchats.find((s) => s.id === selectedThreadId) ??
                  headline
              );
            }}
            className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 text-left"
          >
            <DspChatAvatar
              firstName={avatarNames?.firstName ?? name}
              lastName={avatarNames?.lastName ?? ''}
              variant="counterparty"
              size="sm"
              className="border border-mediumDarkBorder text-[12px]"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-grey500">
                {displayName}
              </p>
              <p className="mt-0.5 text-[10px] text-grey400">
                {subchatCountLabel}
                {!isExpanded && headline.lastMessagePreview?.trim()
                  ? ` · ${headline.lastMessagePreview.trim()}`
                  : null}
              </p>
            </div>
          </button>
          <div className="flex min-h-[40px] shrink-0 flex-col items-end gap-1">
            <div
              className={clsx(
                'flex flex-col items-end gap-1',
                hasParentActions &&
                  'group-hover/parent:hidden group-focus-within/parent:hidden'
              )}
            >
              <span className="text-[10px] text-grey500">{parentTime}</span>
              <UnreadBadge count={unreadTotal} />
            </div>
            {hasParentActions ? (
              <RowHoverActions
                groupClassName="group-hover/parent"
                size="md"
                showArchive={showArchive}
                showRestore={showRestore}
                showDelete={showDeleteConversation}
                disabled={isActionLoading}
                archiveLabel={t('actionCenter:modals.archiveConversationTitle')}
                restoreLabel={t('actionCenter:modals.restoreConversationTitle')}
                deleteLabel={t('actionCenter:modals.deleteConversationTitle')}
                onArchive={() => onArchive?.(headline, group.subchats)}
                onRestore={() => onRestore?.(headline, group.subchats)}
                onDelete={() => onDeleteConversation?.(group)}
              />
            ) : null}
          </div>
        </div>
      </div>

      {isExpanded ? (
        <div className="ml-3 mr-1 mt-1 border-l-2 border-dsp-cta/30 pl-2">
          <div className="flex flex-col">
            <div
              className={clsx(
                'space-y-1.5 overflow-y-auto pr-0.5',
                SUBCHAT_LIST_MAX_HEIGHT_CLASS
              )}
            >
              {visibleSubchats.map((subchat) => {
            const index = sortedSubchatsForLabel.findIndex(
              (s) => s.id === subchat.id
            );
            const title = subchatTitle(subchat, index >= 0 ? index : 0);
            const isActive = subchat.id === selectedThreadId;
            const unreadCount = getUnreadMessageCount(
              subchat,
              currentUserId
            );
            const preview =
              subchat.lastMessagePreview?.trim() ||
              t('actionCenter:empty.noMessagesYet');
            const time = formatListTime(
              subchat.lastMessageAt || subchat.updatedAt || subchat.createdAt
            );

            return (
              <div
                key={subchat.id}
                className={clsx(
                  'group/sub relative rounded-lg border px-3 py-2.5 transition-colors',
                  isActive
                    ? 'border-dsp-cta/40 bg-dsp-cta/5'
                    : 'border-border bg-card hover:bg-muted/40'
                )}
              >
                <div className="flex items-start gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectThread(subchat)}
                    className="min-w-0 flex-1 cursor-pointer text-left"
                  >
                    <p
                      className={clsx(
                        'truncate text-sm font-semibold',
                        isActive ? 'text-dsp-cta' : 'text-grey500'
                      )}
                    >
                      {title}
                    </p>
                    <p className="mt-1 line-clamp-2 text-[10px] text-grey400">
                      {preview}
                    </p>
                  </button>
                  <div className="flex min-h-[36px] shrink-0 flex-col items-end gap-1">
                    <div
                      className={clsx(
                        'flex flex-col items-end gap-1',
                        hasSubchatActions &&
                          'group-hover/sub:hidden group-focus-within/sub:hidden'
                      )}
                    >
                      <span className="text-[10px] text-grey400">{time}</span>
                      <UnreadBadge count={unreadCount} />
                    </div>
                    {hasSubchatActions ? (
                      <RowHoverActions
                        groupClassName="group-hover/sub"
                        size="sm"
                        showArchive={showArchive}
                        showRestore={showRestore}
                        showDelete={showDelete}
                        disabled={isActionLoading}
                        archiveLabel={t(
                          'actionCenter:modals.archiveConversationTitle'
                        )}
                        restoreLabel={t(
                          'actionCenter:modals.restoreConversationTitle'
                        )}
                        deleteLabel={t('actionCenter:modals.deleteSubchatTitle', {
                          name: title
                        })}
                        onArchive={() => onArchive?.(subchat)}
                        onRestore={() => onRestore?.(subchat)}
                        onDelete={() => onDeleteSubchat?.(subchat)}
                      />
                    ) : null}
                  </div>
                </div>
              </div>
            );
              })}
            </div>
            {hasMoreSubchats ? (
              <button
                type="button"
                onClick={() =>
                  setVisibleSubchatLimit((prev) =>
                    Math.min(
                      group.subchats.length,
                      prev + SUBCHAT_LIST_PAGE_SIZE
                    )
                  )
                }
                className="mt-1.5 w-full shrink-0 cursor-pointer rounded-md border border-border bg-muted/40 py-2 text-center text-xs font-semibold text-dsp-link hover:bg-muted/70"
              >
                {t('actionCenter:chat.loadMoreSubchats', {
                  count: Math.min(
                    remainingSubchatCount,
                    SUBCHAT_LIST_PAGE_SIZE
                  )
                })}
              </button>
            ) : null}
          </div>

          {canCreateSubchat && listFilter === 'active' ? (
            <div className="mt-2 rounded-lg border border-border bg-muted/30 p-3 space-y-2">
              <p className="text-[11px] font-medium text-dsp-cta">
                {t('actionCenter:chat.newSubchatHeading', { name: displayName })}
              </p>
              <input
                type="text"
                value={newSubchatName}
                maxLength={255}
                onChange={(e) => {
                  setNewSubchatName(e.target.value);
                  if (createError) setCreateError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleCreate();
                  }
                }}
                placeholder={t('actionCenter:chat.subchatNamePlaceholder')}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-dsp-cta/40"
              />
              {createError ? (
                <p className="text-xs text-red-600">{createError}</p>
              ) : null}
              <button
                type="button"
                disabled={isCreatingSubchat}
                onClick={() => void handleCreate()}
                className="flex w-full cursor-pointer items-center justify-center gap-1 rounded-md bg-dsp-cta px-3 py-2.5 text-sm font-semibold text-on-brand hover:opacity-90 disabled:opacity-60"
              >
                <Icon name="plus" className="h-4 w-4" />
                {t('actionCenter:chat.createSubchatButton')}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};

export default PeerConversationSidebarGroup;
