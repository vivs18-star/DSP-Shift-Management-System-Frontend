import { useCallback, useLayoutEffect, useMemo, useState } from 'react';

import { dspMessagesTokens } from '@features/Caregiver/Messages/utils/dspMessagesTokens';
import { showToast } from '@helper/index';
import { useTranslation } from 'react-i18next';

import { chatApi } from '@/api/chat';
import { UserDTO } from '@/api/types/user.dto';
import { useDebounce } from '@/hooks/useDebounce';
import { useInfiniteUsers } from '@/hooks/useInfiniteUsers';
import Button from '@/lib/Common/Button';
import Icon from '@/lib/Common/Icon';
import Modal from '@/lib/Common/Modal';
import { UserModalType } from '@/types';

import { useChatUserListInfiniteScroll } from '../hooks/useChatUserListInfiniteScroll';
import {
  chatModalBodyClassName,
  chatModalFooterButtonsClassName,
  chatModalFooterLayoutClassName,
  chatModalHeaderActionsClassName,
  chatModalOverlayClassName,
  chatModalPrimaryButtonClassName,
  chatModalSecondaryButtonClassName,
  chatModalTitleClassName,
  chatModalTitleContentClassName,
  chatModalTitleLayoutClassName,
  chatParticipantPickerBodyClassName,
  chatParticipantPickerFooterClassName,
  chatParticipantPickerListClassName,
  chatParticipantPickerModalShellClassName,
  chatSelectedUserChipClassName,
  chatSelectedUserChipRemoveClassName
} from '../utils/chatModalStyles';

import ChatUserSelectRow from './ChatUserSelectRow';

type AddGroupParticipantsModalProps = {
  isOpen: boolean;
  onClose: () => void;
  threadId: string;
  existingParticipantIds: string[];
  onAdded?: () => void;
};

const AddGroupParticipantsModal = ({
  isOpen,
  onClose,
  threadId,
  existingParticipantIds,
  onAdded
}: AddGroupParticipantsModalProps) => {
  const { t } = useTranslation('actionCenter');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUsers, setSelectedUsers] = useState<UserModalType[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const debouncedSearch = useDebounce(searchQuery.trim(), 400);

  const existingIds = useMemo(
    () => new Set(existingParticipantIds),
    [existingParticipantIds]
  );

  useLayoutEffect(() => {
    if (!isOpen) {
      setSearchQuery('');
      setSelectedUsers([]);
    }
  }, [isOpen]);

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isPending } =
    useInfiniteUsers({
      search: debouncedSearch,
      enabled: isOpen
    });

  const users = useMemo(() => {
    if (!data) return [];
    return data.pages
      .flatMap((page) =>
        page.rows.map((user: Partial<UserDTO>) => ({
          id: user.id!,
          name: `${user.firstName} ${user.lastName}`.trim(),
          email: user.email!,
          role: user.role?.name || 'Unknown',
          roleSlug: user.role?.slug
        }))
      )
      .filter((user) => !existingIds.has(user.id));
  }, [data, existingIds]);

  const { scrollContainerRef, loadMoreSentinelRef, handleScroll } =
    useChatUserListInfiniteScroll({
      enabled: isOpen,
      hasNextPage: Boolean(hasNextPage),
      isFetchingNextPage,
      fetchNextPage,
      itemCount: users.length
    });

  const toggleUser = useCallback((user: UserModalType) => {
    setSelectedUsers((prev) => {
      const exists = prev.some((row) => row.id === user.id);
      if (exists) return prev.filter((row) => row.id !== user.id);
      return [...prev, user];
    });
  }, []);

  const handleSubmit = async () => {
    if (!selectedUsers.length) {
      showToast(t('toast.selectAtLeastOneUser'), 'ERROR');
      return;
    }

    try {
      setIsSubmitting(true);
      await chatApi.addThreadParticipants(
        threadId,
        selectedUsers.map((user) => user.id)
      );
      showToast(t('toast.participantsAdded'), 'SUCCESS');
      onAdded?.();
      onClose();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : t('toast.failedToAddParticipants');
      showToast(message, 'ERROR');
    } finally {
      setIsSubmitting(false);
    }
  };

  const modalTitle = (
    <div className={chatModalTitleLayoutClassName}>
      <div className={chatModalTitleContentClassName}>
        <span className={dspMessagesTokens.newMessageHeaderIcon} aria-hidden>
          <Icon name="users" className="icon-wrapper h-5 w-5 text-dsp-cta" />
        </span>
        <div className="min-w-0">
          <p className="text-base font-semibold leading-7 text-foreground sm:text-lg">
            {t('modals.addParticipantsTitle')}
          </p>
          <p className="text-xs font-normal leading-normal text-muted-foreground sm:text-sm">
            {t('modals.addParticipantsSubtitle')}
          </p>
        </div>
      </div>
      <div className={chatModalHeaderActionsClassName}>
        <button
          type="button"
          onClick={onClose}
          className={dspMessagesTokens.newMessageCloseButton}
          aria-label={t('modals.closeAddParticipantsAria')}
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
          onClick={onClose}
          className={chatModalSecondaryButtonClassName}
        >
          {t('modals.cancel')}
        </button>
        <Button
          variant="filled"
          title={t('modals.addParticipantsTitle')}
          onClick={() => void handleSubmit()}
          isDisabled={isSubmitting || selectedUsers.length === 0}
          isLoading={isSubmitting}
          className={chatModalPrimaryButtonClassName}
          parentClassName="w-full sm:w-auto"
        />
      </div>
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      hideCloseButton
      title={modalTitle}
      width="custom"
      parentClassName={`${chatModalOverlayClassName} z-[120]`}
      className={chatParticipantPickerModalShellClassName}
      parentTitleClassName={chatModalTitleClassName}
      parentTitleInnerClassName="flex items-start"
      modalBodyRGClassName={chatModalBodyClassName}
      footer={modalFooter}
      footerClassName={chatParticipantPickerFooterClassName}
    >
      <div className={chatParticipantPickerBodyClassName}>
        <div className="relative shrink-0">
          <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
            <Icon
              name="search"
              className="icon-wrapper h-5 w-5 text-muted-foreground"
            />
          </div>
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={t('modals.searchUsersPlaceholder')}
            className="w-full rounded-lg border border-border bg-input-background py-2.5 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-transparent focus:outline-none focus:ring-2 focus:ring-dsp-cta/30"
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
                  onClick={() => toggleUser(user)}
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
          className={chatParticipantPickerListClassName}
        >
          {isPending ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">
              {t('modals.loadingUsers')}
            </p>
          ) : users.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">
              {t('modals.noUsersToAdd')}
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {users.map((user) => {
                const isSelected = selectedUsers.some(
                  (row) => row.id === user.id
                );
                return (
                  <li key={user.id}>
                    <ChatUserSelectRow
                      name={user.name}
                      role={user.role}
                      email={user.email}
                      isSelected={isSelected}
                      onClick={() => toggleUser(user)}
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

          {hasNextPage && !isPending ? (
            <div className="border-t border-border px-4 py-3 text-center text-xs text-muted-foreground">
              {isFetchingNextPage
                ? t('modals.loadingMoreUsers')
                : t('modals.scrollToLoadMore')}
            </div>
          ) : null}
        </div>
      </div>
    </Modal>
  );
};

export default AddGroupParticipantsModal;
