import React, { useState, useMemo, useCallback, useLayoutEffect } from 'react';

import ChatUserSelectRow from '@features/admin/ActionCenter/components/ChatUserSelectRow';
import { useChatUserListInfiniteScroll } from '@features/admin/ActionCenter/hooks/useChatUserListInfiniteScroll';
import {
  chatComposeModalShellClassName,
  chatModalBodyClassName,
  chatModalFooterButtonsClassName,
  chatModalFooterClassName,
  chatModalFooterLayoutClassName,
  chatModalHeaderActionsClassName,
  chatModalOverlayClassName,
  chatModalPrimaryButtonClassName,
  chatModalSecondaryButtonClassName,
  chatModalTitleClassName,
  chatModalTitleContentClassName,
  chatModalTitleLayoutClassName,
  chatSelectedUserChipClassName,
  chatSelectedUserChipRemoveClassName,
  chatUserListContainerClassName,
  chatUserListModalBodyClassName
} from '@features/admin/ActionCenter/utils/chatModalStyles';
import { dspMessagesTokens } from '@features/Caregiver/Messages/utils/dspMessagesTokens';
import { DspRecipientListSkeleton } from '@lib/Common/Skeleton';
import { useTranslation } from 'react-i18next';

import { type CreateThreadResult } from '@/api/chat';
import { UserDTO } from '@/api/types/user.dto';
import { formatRoleDisplayName } from '@/helper/roleDisplayName';
import { useDebounce } from '@/hooks/useDebounce';
import { useInfiniteUsers } from '@/hooks/useInfiniteUsers';
import Button from '@/lib/Common/Button';
import Icon from '@/lib/Common/Icon';
import Modal from '@/lib/Common/Modal';
import { UserModalType } from '@/types';

import ChatConfirmationModal from '../ChatConfirmationModal';

export interface ChatCreatedPayload {
  result: CreateThreadResult;
  selectedUsers: UserModalType[];
  conversationName?: string;
  message: string;
}

interface UsersModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUserSelect?: (selectedUsers: UserModalType[]) => void;
  /** Fired right after a thread is created successfully. */
  onChatCreated?: (payload: ChatCreatedPayload) => void;
  /** Open an existing 1:1 thread instead of composing a duplicate. */
  onOpenExistingChat?: (threadId: string) => void;
}

const UsersModal: React.FC<UsersModalProps> = ({
  isOpen,
  onClose,
  onUserSelect,
  onChatCreated
}) => {
  const { t } = useTranslation('actionCenter');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUsers, setSelectedUsers] = useState<UserModalType[]>([]);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const debouncedSearch = useDebounce(searchQuery.trim(), 400);

  useLayoutEffect(() => {
    if (!isOpen) {
      setSearchQuery('');
      setSelectedUsers([]);
      setShowConfirmation(false);
    }
  }, [isOpen]);

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isPending } =
    useInfiniteUsers({
      search: debouncedSearch,
      enabled: isOpen
    });

  const isInitialUsersLoading = isOpen && isPending;

  const users = useMemo(() => {
    if (!data) return [];
    return data.pages.flatMap((page) =>
      page.rows.map((user: Partial<UserDTO>) => ({
        id: user.id!,
        name: `${user.firstName} ${user.lastName}`.trim(),
        email: user.email!,
        role:
          formatRoleDisplayName(user.role?.name, user.role?.slug) ||
          t('chat.unknownUser'),
        roleSlug: user.role?.slug
      }))
    );
  }, [data, t]);

  const { scrollContainerRef, loadMoreSentinelRef, handleScroll } =
    useChatUserListInfiniteScroll({
      enabled: isOpen,
      hasNextPage: Boolean(hasNextPage),
      isFetchingNextPage,
      fetchNextPage,
      itemCount: users.length
    });

  const handleUserToggle = useCallback((user: UserModalType) => {
    setSelectedUsers((prev) => {
      const isSelected = prev.some((selected) => selected.id === user.id);
      if (isSelected) {
        return prev.filter((selected) => selected.id !== user.id);
      }
      return [...prev, user];
    });
  }, []);

  const handleNext = async () => {
    if (selectedUsers.length === 0) return;
    setShowConfirmation(true);
  };

  const handleCreateChat = (payload: {
    message: string;
    conversationName?: string;
    result: CreateThreadResult;
  }) => {
    onUserSelect?.(selectedUsers);
    onChatCreated?.({
      ...payload,
      selectedUsers
    });
    setShowConfirmation(false);
    onClose();
  };

  const handleCancelConfirmation = () => {
    setShowConfirmation(false);
  };

  const handleCancel = () => {
    setSelectedUsers([]);
    onClose();
  };

  const modalTitle = (
    <div className={chatModalTitleLayoutClassName}>
      <div className={chatModalTitleContentClassName}>
        <span className={dspMessagesTokens.newMessageHeaderIcon} aria-hidden>
          <Icon
            name="messagecheck"
            className="icon-wrapper h-5 w-5 text-dsp-cta"
          />
        </span>
        <div className="min-w-0">
          <p className="text-base font-semibold leading-7 text-foreground sm:text-lg">
            {t('buttons.newChat')}
          </p>
          <p className="text-xs font-normal leading-normal text-muted-foreground sm:text-sm">
            {t('modals.newChatSubtitle')}
          </p>
        </div>
      </div>
      <div className={chatModalHeaderActionsClassName}>
        <button
          type="button"
          onClick={handleCancel}
          className={dspMessagesTokens.newMessageCloseButton}
          aria-label={t('modals.closeNewChatAria')}
        >
          <Icon
            name="close"
            className="icon-wrapper h-5 w-5 text-muted-foreground"
          />
        </button>
      </div>
    </div>
  );

  const modalFooter = (
    <div className={chatModalFooterLayoutClassName}>
      <span className="text-center text-sm text-muted-foreground sm:text-left">
        {t('modals.usersSelected', { count: selectedUsers.length })}
      </span>
      <div className={chatModalFooterButtonsClassName}>
        <button
          type="button"
          onClick={handleCancel}
          className={chatModalSecondaryButtonClassName}
        >
          {t('modals.cancel')}
        </button>
        <Button
          variant="filled"
          title={t('modals.next')}
          onClick={() => {
            void handleNext();
          }}
          isDisabled={selectedUsers.length === 0}
          className={chatModalPrimaryButtonClassName}
          parentClassName="w-full sm:w-auto"
        />
      </div>
    </div>
  );

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleCancel}
        hideCloseButton
        title={modalTitle}
        width="custom"
        parentClassName={chatModalOverlayClassName}
        className={chatComposeModalShellClassName}
        parentTitleClassName={chatModalTitleClassName}
        parentTitleInnerClassName="flex items-start"
        modalBodyRGClassName={chatModalBodyClassName}
        footer={modalFooter}
        footerClassName={chatModalFooterClassName}
      >
        <div className={chatUserListModalBodyClassName}>
          <div className="relative shrink-0">
            <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
              <Icon
                name="search"
                className="icon-wrapper h-5 w-5 text-muted-foreground"
              />
            </div>
            <input
              type="text"
              placeholder={t('modals.searchUsersPlaceholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-border bg-input-background py-3 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-transparent focus:outline-none focus:ring-2 focus:ring-dsp-cta/30"
            />
          </div>

          {selectedUsers.length > 0 ? (
            <div className="flex shrink-0 flex-wrap gap-2">
              {selectedUsers.map((user) => (
                <div key={user.id} className={chatSelectedUserChipClassName}>
                  <span className="text-sm font-medium text-foreground">
                    {user.name}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleUserToggle(user);
                    }}
                    className={chatSelectedUserChipRemoveClassName}
                    aria-label={t('modals.removeUserAria', { name: user.name })}
                  >
                    <Icon name="close" className="icon-wrapper h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          <div
            ref={scrollContainerRef}
            onScroll={handleScroll}
            className={chatUserListContainerClassName}
          >
            {isInitialUsersLoading ? (
              <DspRecipientListSkeleton count={5} />
            ) : users.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-muted-foreground">
                {debouncedSearch
                  ? t('modals.noUsersSearch')
                  : t('modals.noActiveUsers')}
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {users.map((user: UserModalType) => {
                  const isSelected = selectedUsers.some(
                    (selected) => selected.id === user.id
                  );
                  return (
                    <li key={user.id}>
                      <ChatUserSelectRow
                        name={user.name}
                        role={user.role}
                        email={user.email}
                        isSelected={isSelected}
                        onClick={() => handleUserToggle(user)}
                      />
                    </li>
                  );
                })}
              </ul>
            )}

            <div
              ref={loadMoreSentinelRef}
              className="h-px shrink-0"
              aria-hidden
            />

            {hasNextPage && !isInitialUsersLoading ? (
              <div className="border-t border-border px-4 py-3 text-center text-xs text-muted-foreground">
                {isFetchingNextPage
                  ? t('modals.loadingMoreUsers')
                  : t('modals.scrollToLoadMore')}
              </div>
            ) : null}
          </div>

          <p className="shrink-0 text-xs leading-relaxed text-muted-foreground">
            {t('modals.selectUsersHint')}
          </p>
        </div>
      </Modal>

      <ChatConfirmationModal
        isOpen={showConfirmation}
        onClose={handleCancelConfirmation}
        selectedUsers={selectedUsers}
        onCreateChat={handleCreateChat}
      />
    </>
  );
};

export default UsersModal;
