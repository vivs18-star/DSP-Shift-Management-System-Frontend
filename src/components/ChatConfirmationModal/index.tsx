import React, { useEffect, useRef } from 'react';

import {
  CHAT_ATTACHMENT_ACCEPT_ATTR,
  parseChatSendErrorMessage,
  validateChatAttachmentFile
} from '@features/admin/ActionCenter/utils/chatAttachmentRules';
import {
  chatComposeModalShellClassName,
  chatModalContentClassName,
  chatModalFooterButtonsClassName,
  chatModalFooterClassName,
  chatModalHeaderActionsClassName,
  chatModalOverlayClassName,
  chatModalPrimaryButtonClassName,
  chatModalSecondaryButtonClassName,
  chatModalTitleClassName,
  chatModalTitleContentClassName,
  chatModalTitleLayoutClassName
} from '@features/admin/ActionCenter/utils/chatModalStyles';
import { dspMessagesTokens } from '@features/Caregiver/Messages/utils/dspMessagesTokens';
import { showToast } from '@helper/index';
import { yupResolver } from '@hookform/resolvers/yup';
import InputField from '@lib/Common/Input';
import { CreateChatSchema } from '@schema/chatSchema';
import { useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { Resolver, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { chatApi, CreateThreadDto, CreateThreadResult } from '@/api/chat';
import Button from '@/lib/Common/Button';
import Icon from '@/lib/Common/Icon';
import Modal from '@/lib/Common/Modal';
import { CreateChatSchemaType, UserModalType } from '@/types';

interface ChatConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedUsers: UserModalType[];
  /** When true, always opens a new direct thread with the same peer(s). */
  forceNew?: boolean;
  onCreateChat: (data: {
    message: string;
    conversationName?: string;
    result: CreateThreadResult;
  }) => void;
}

const ChatConfirmationModal: React.FC<ChatConfirmationModalProps> = ({
  isOpen,
  onClose,
  selectedUsers,
  forceNew = false,
  onCreateChat
}) => {
  const { t } = useTranslation('actionCenter');
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isSending, setIsSending] = React.useState(false);
  const [attachedFile, setAttachedFile] = React.useState<File | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors }
  } = useForm<CreateChatSchemaType>({
    resolver: yupResolver(CreateChatSchema) as Resolver<CreateChatSchemaType>
  });

  const isGroupChat = selectedUsers.length > 1;

  useEffect(() => {
    if (!isOpen) {
      reset({ title: '', message: '' });
      setAttachedFile(null);
    }
  }, [isOpen, reset]);

  const handleClose = () => {
    reset({ title: '', message: '' });
    setAttachedFile(null);
    onClose();
  };

  const handleAttachmentChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const validation = validateChatAttachmentFile(file);
    if (!validation.ok) {
      showToast(validation.message, 'ERROR');
      return;
    }
    setAttachedFile(file);
  };

  const onSubmit = async (data: CreateChatSchemaType) => {
    try {
      setIsSending(true);
      const threadData: CreateThreadDto = {
        title: data.title || undefined,
        message: data.message,
        participantIds: selectedUsers.map((user) => user.id),
        ...(forceNew ? { forceNew: true } : {})
      };

      const result = await chatApi.createThread(threadData);

      if (attachedFile) {
        await chatApi.sendMessage(
          { threadId: result.threadId, message: '' },
          attachedFile
        );
      }

      await queryClient.invalidateQueries({
        queryKey: ['my-chats'],
        refetchType: 'all'
      });
      await queryClient.refetchQueries({ queryKey: ['my-chats'] });
      void queryClient.invalidateQueries({ queryKey: ['chat', 'direct-with'] });

      onCreateChat({
        message: data.message,
        conversationName: data.title,
        result
      });
      showToast(t('toast.chatCreatedSuccess'), 'SUCCESS');
      reset();
      setAttachedFile(null);
    } catch (error) {
      const msg = parseChatSendErrorMessage(error);
      showToast(msg, 'ERROR');
      console.error('Error creating chat:', error);
    } finally {
      setIsSending(false);
    }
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
            {t('modals.composeSubtitle')}
          </p>
        </div>
      </div>
      <div className={chatModalHeaderActionsClassName}>
        <button
          type="button"
          onClick={handleClose}
          className={dspMessagesTokens.newMessageCloseButton}
          aria-label={t('modals.backToUserSelectionAria')}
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
    <div className={chatModalFooterButtonsClassName}>
      <button
        type="button"
        onClick={handleClose}
        className={chatModalSecondaryButtonClassName}
      >
        {t('modals.back')}
      </button>
      <Button
        type="submit"
        form="admin-new-chat-form"
        variant="filled"
        title={t('modals.sendMessage')}
        isDisabled={isSending}
        isLoading={isSending}
        icon={
          <Icon name="sendplane" className="icon-wrapper h-4 w-4 text-white" />
        }
        isIconFirst
        className={clsx(chatModalPrimaryButtonClassName, 'sm:min-w-[160px]!')}
        parentClassName="w-full sm:w-auto"
      />
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      hideCloseButton
      title={modalTitle}
      width="custom"
      parentClassName={chatModalOverlayClassName}
      className={chatComposeModalShellClassName}
      parentTitleClassName={chatModalTitleClassName}
      contentClassName={chatModalContentClassName}
      footer={modalFooter}
      footerClassName={chatModalFooterClassName}
    >
      <form
        id="admin-new-chat-form"
        onSubmit={handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
      >
        {isGroupChat ? (
          <InputField
            label={t('modals.conversationNameOptional')}
            placeholder={t('modals.conversationNamePlaceholder')}
            isRequired={false}
            register={register}
            name="title"
            type="text"
            error={errors.title?.message}
            labelClassName="text-muted-foreground"
          />
        ) : null}

        <div>
          <label className="mb-2 block text-sm font-medium leading-5 text-muted-foreground">
            {t('modals.toLabel')}
          </label>
          <div className="flex flex-wrap gap-2 rounded-xl border border-border bg-muted/30 p-3 dark:bg-surface/40">
            {selectedUsers.map((user) => (
              <span
                key={user.id}
                className="inline-flex items-center rounded-full border border-border bg-dsp-cta/10 px-3 py-1.5 text-sm font-medium text-foreground"
              >
                {user.name}
              </span>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium leading-5 text-muted-foreground">
            {t('modals.messageLabel')}
            <span className="ml-1 text-red-500">*</span>
          </label>

          {attachedFile ? (
            <div className="mb-3 flex items-center justify-between rounded-lg border border-border bg-muted/40 px-3 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <Icon
                  name="paperclip"
                  className="icon-wrapper h-4 w-4 shrink-0 text-muted-foreground"
                />
                <span className="truncate text-sm text-foreground">
                  {attachedFile.name}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAttachedFile(null)}
                className="cursor-pointer rounded p-1 transition-colors hover:bg-muted"
                aria-label={t('modals.removeAttachmentAria')}
              >
                <Icon name="close" className="h-3 w-3 text-muted-foreground" />
              </button>
            </div>
          ) : null}

          <div className="relative rounded-lg border border-border bg-input-background">
            <textarea
              {...register('message')}
              placeholder={t('modals.messagePlaceholder')}
              rows={4}
              className="min-h-[96px] w-full resize-none border-0 bg-transparent px-3 pb-10 pt-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none dark:placeholder:text-[#bcbcbc]"
            />
            <div className="absolute bottom-2 left-2 flex items-center gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept={CHAT_ATTACHMENT_ACCEPT_ATTR}
                onChange={handleAttachmentChange}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={clsx(
                  'inline-flex cursor-pointer items-center justify-center rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground'
                )}
                aria-label={t('modals.attachFileAria')}
              >
                <Icon name="paperclip" className="icon-wrapper h-4 w-4" />
              </button>
            </div>
          </div>
          {errors.message?.message ? (
            <p className="mt-1.5 text-xs text-red-500">
              {errors.message.message}
            </p>
          ) : null}
        </div>
      </form>
    </Modal>
  );
};

export default ChatConfirmationModal;
