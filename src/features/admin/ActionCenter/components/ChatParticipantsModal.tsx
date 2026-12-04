import { useState } from 'react';

import {
  participantDisplayName,
  participantRole
} from '@features/admin/ActionCenter/utils/chatParticipants';
import DspChatAvatar from '@features/Caregiver/Messages/components/DspChatAvatar';
import { dspMessagesTokens } from '@features/Caregiver/Messages/utils/dspMessagesTokens';
import { showToast } from '@helper/index';
import DeleteModal from '@lib/Common/DeleteModal';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { chatApi, type ChatParticipantResponse } from '@/api/chat';

import {
  chatComposeModalShellClassName,
  chatInteractiveSurfaceClassName,
  chatModalAddParticipantsButtonClassName,
  chatModalBodyClassName,
  chatModalHeaderActionsClassName,
  chatModalOverlayClassName,
  chatModalScrollableClassName,
  chatModalTitleClassName,
  chatModalTitleContentClassName,
  chatModalTitleLayoutClassName,
  splitDisplayName
} from '../utils/chatModalStyles';

import AddGroupParticipantsModal from './AddGroupParticipantsModal';

type ChatParticipantsModalProps = {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  threadId?: string;
  participants?: ChatParticipantResponse[];
  currentUserId?: string;
  canManageParticipants?: boolean;
  onParticipantsChanged?: () => void;
};

const ChatParticipantsModal = ({
  isOpen,
  onClose,
  title: titleProp,
  threadId,
  participants,
  currentUserId,
  canManageParticipants = false,
  onParticipantsChanged
}: ChatParticipantsModalProps) => {
  const { t } = useTranslation('actionCenter');
  const title = titleProp ?? t('modals.participantsTitle');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [removeTarget, setRemoveTarget] =
    useState<ChatParticipantResponse | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);

  const participantList = participants ?? [];
  const sorted = [...participantList].sort((a, b) => {
    const nameA = participantDisplayName(a).toLowerCase();
    const nameB = participantDisplayName(b).toLowerCase();
    return nameA.localeCompare(nameB);
  });

  const existingParticipantIds = participantList.map(
    (participant) => participant.userId
  );

  const confirmRemove = async () => {
    if (!threadId || !removeTarget?.userId) return;

    try {
      setIsRemoving(true);
      await chatApi.removeThreadParticipant(threadId, removeTarget.userId);
      showToast(t('toast.participantRemoved'), 'SUCCESS');
      setRemoveTarget(null);
      onParticipantsChanged?.();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : t('toast.failedToRemoveParticipant');
      showToast(message, 'ERROR');
    } finally {
      setIsRemoving(false);
    }
  };

  const modalTitle = (
    <div className={chatModalTitleLayoutClassName}>
      <div className={chatModalTitleContentClassName}>
        <span className={dspMessagesTokens.newMessageHeaderIcon} aria-hidden>
          <Icon name="users" className="icon-wrapper h-5 w-5 text-dsp-cta" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-base font-semibold leading-7 text-foreground sm:text-lg">
            {title}
          </p>
          <p className="text-xs font-normal leading-normal text-muted-foreground sm:text-sm">
            {t('chat.participantCount', { count: sorted.length })}
          </p>
        </div>
      </div>
      <div className={chatModalHeaderActionsClassName}>
        <button
          type="button"
          onClick={onClose}
          className={dspMessagesTokens.newMessageCloseButton}
          aria-label={t('modals.closeParticipantsAria')}
        >
          <Icon
            name="close"
            className="icon-wrapper h-5 w-5 text-muted-foreground"
          />
        </button>
      </div>
    </div>
  );

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        hideCloseButton
        title={modalTitle}
        width="custom"
        parentClassName={chatModalOverlayClassName}
        className={clsx(
          chatComposeModalShellClassName,
          chatInteractiveSurfaceClassName,
          'sm:max-w-[480px]!'
        )}
        parentTitleClassName={chatModalTitleClassName}
        parentTitleInnerClassName="flex items-start"
        modalBodyRGClassName={chatModalBodyClassName}
      >
        <div className="flex min-h-0 flex-1 flex-col gap-4">
          {canManageParticipants && threadId ? (
            <button
              type="button"
              onClick={() => setIsAddOpen(true)}
              className={chatModalAddParticipantsButtonClassName}
            >
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-dsp-cta/20 dark:bg-success700/25"
                aria-hidden
              >
                <Icon
                  name="adduser"
                  className="icon-wrapper h-4 w-4 text-dsp-cta dark:text-dsp-cta"
                />
              </span>
              {t('modals.addParticipantsTitle')}
            </button>
          ) : null}

          {sorted.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {t('modals.noParticipantsFound')}
            </p>
          ) : (
            <ul
              className={clsx(
                chatModalScrollableClassName,
                'max-h-[min(50vh,380px)] divide-y divide-border rounded-xl border border-border bg-card dark:bg-surface/40'
              )}
            >
              {sorted.map((participant) => {
                const name = participantDisplayName(participant);
                const role = participantRole(participant);
                const isMe = participant.userId === currentUserId;
                const canRemove =
                  Boolean(threadId) &&
                  (canManageParticipants || isMe) &&
                  sorted.length > 2;
                const resolvedName = splitDisplayName(name);
                const avatarFirstName =
                  participant.user?.firstName ??
                  (resolvedName.firstName || name);
                const avatarLastName =
                  participant.user?.lastName ?? resolvedName.lastName;

                return (
                  <li
                    key={participant.userId}
                    className="flex items-center gap-3 px-4 py-3"
                  >
                    <DspChatAvatar
                      firstName={avatarFirstName}
                      lastName={avatarLastName}
                      variant={isMe ? 'self' : 'counterparty'}
                      size="md"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {name}
                        {isMe ? (
                          <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                            {t('modals.you')}
                          </span>
                        ) : null}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        <span className="text-dsp-link dark:text-dsp-cta">
                          {role}
                        </span>
                        {participant.user?.email
                          ? ` · ${participant.user.email}`
                          : null}
                      </p>
                    </div>
                    {canRemove ? (
                      <button
                        type="button"
                        onClick={() => setRemoveTarget(participant)}
                        className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border bg-card text-red transition-colors hover:bg-red-50 dark:hover:bg-red-950/20"
                        aria-label={
                          isMe
                            ? t('modals.leaveGroup')
                            : t('modals.removeFromGroupAria', { name })
                        }
                      >
                        <Icon name="close" className="h-4 w-4" />
                      </button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Modal>

      {threadId ? (
        <AddGroupParticipantsModal
          isOpen={isAddOpen}
          onClose={() => setIsAddOpen(false)}
          threadId={threadId}
          existingParticipantIds={existingParticipantIds}
          onAdded={onParticipantsChanged}
        />
      ) : null}

      <DeleteModal
        isOpen={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={confirmRemove}
        title={
          removeTarget?.userId === currentUserId
            ? t('modals.leaveGroup')
            : t('modals.removeParticipant')
        }
        description={
          removeTarget?.userId === currentUserId
            ? t('modals.leaveGroupConfirm')
            : t('modals.removeParticipantConfirm', {
                name: participantDisplayName(removeTarget ?? undefined)
              })
        }
        confirmButtonText={
          removeTarget?.userId === currentUserId
            ? t('modals.leaveGroup')
            : t('modals.remove')
        }
        cancelButtonText={t('modals.cancel')}
        isLoading={isRemoving}
        parentClassName="z-[120]"
      />
    </>
  );
};

export default ChatParticipantsModal;
