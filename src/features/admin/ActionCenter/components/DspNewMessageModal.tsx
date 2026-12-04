import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react';

import {
  userRepository,
  type DspChatAdminContact
} from '@api/repositories/user';
import ChatUserSelectRow from '@features/admin/ActionCenter/components/ChatUserSelectRow';
import {
  chatComposeModalShellClassName,
  chatModalContentClassName,
  chatModalFooterButtonsClassName,
  chatModalFooterClassName,
  chatModalFooterLayoutClassName,
  chatModalHeaderActionsClassName,
  chatModalIconActionClassName,
  chatModalIconActionLabelClassName,
  chatModalOverlayClassName,
  chatModalPrimaryButtonClassName,
  chatModalSecondaryButtonClassName,
  chatModalTitleClassName,
  chatModalTitleContentClassName,
  chatModalTitleLayoutClassName,
  chatSelectedUserChipClassName,
  chatSelectedUserChipRemoveClassName,
  chatUserListContainerClassName
} from '@features/admin/ActionCenter/utils/chatModalStyles';
import { dspMessagesTokens } from '@features/Caregiver/Messages/utils/dspMessagesTokens';
import {
  clearDspNewMessageDraft,
  hasDspNewMessageDraftContent,
  readDspNewMessageDraft,
  writeDspNewMessageDraft,
  type DspNewMessageDraft
} from '@features/Caregiver/Messages/utils/dspNewMessageDraftStorage';
import { showToast } from '@helper/index';
import { yupResolver } from '@hookform/resolvers/yup';
import ConfirmationModal from '@lib/Common/ConfirmationModal';
import InputField from '@lib/Common/Input';
import { DspRecipientListSkeleton } from '@lib/Common/Skeleton';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { Resolver, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import * as yup from 'yup';

import { chatApi, CreateThreadDto, CreateThreadResult } from '@/api/chat';
import Button from '@/lib/Common/Button';
import Icon from '@/lib/Common/Icon';
import Modal from '@/lib/Common/Modal';

import {
  CHAT_ATTACHMENT_ACCEPT_ATTR,
  parseChatSendErrorMessage,
  validateChatAttachmentFile
} from '../utils/chatAttachmentRules';

const MESSAGE_MAX_LENGTH = 2000;

export type DspNewMessageFormValues = {
  subject: string;
  message: string;
};

export type DspNewMessageCreatedPayload = {
  result: CreateThreadResult;
  selectedRecipients: DspChatAdminContact[];
  conversationName?: string;
};

export interface DspNewMessageModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSent?: () => void;
  /** Fired with the API result so the parent can open the new thread. */
  onCreated?: (payload: DspNewMessageCreatedPayload) => void;
  /** Fired when a draft is saved or deleted so parents can refresh draft indicators. */
  onDraftChange?: (hasDraft: boolean) => void;
}

function recipientDisplayName(
  recipient: DspChatAdminContact,
  administratorFallback: string
): string {
  const full =
    `${recipient.firstName ?? ''} ${recipient.lastName ?? ''}`.trim();
  return full || recipient.email || administratorFallback;
}

const DspNewMessageModal: React.FC<DspNewMessageModalProps> = ({
  isOpen,
  onClose,
  onSent,
  onCreated,
  onDraftChange
}) => {
  const { t } = useTranslation('actionCenter');
  const queryClient = useQueryClient();
  const authUser = useAppSelector(currentUser);
  const userId = authUser?.id;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const draftRestoredRef = useRef(false);
  const [selectedRecipientIds, setSelectedRecipientIds] = useState<string[]>(
    []
  );
  const [isSending, setIsSending] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [hasSavedDraft, setHasSavedDraft] = useState(false);
  const [isDeleteDraftOpen, setIsDeleteDraftOpen] = useState(false);
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [showRecipientError, setShowRecipientError] = useState(false);

  const dspNewMessageSchema = useMemo(
    () =>
      yup.object({
        subject: yup.string().trim().required(t('modals.subjectRequired')),
        message: yup
          .string()
          .trim()
          .required(t('modals.messageRequired'))
          .max(
            MESSAGE_MAX_LENGTH,
            t('modals.messageMaxLength', { max: MESSAGE_MAX_LENGTH })
          )
      }),
    [t]
  );

  const {
    register,
    handleSubmit,
    reset,
    watch,
    getValues,
    formState: { errors }
  } = useForm<DspNewMessageFormValues>({
    resolver: yupResolver(
      dspNewMessageSchema
    ) as Resolver<DspNewMessageFormValues>,
    defaultValues: {
      subject: '',
      message: ''
    }
  });

  const messageValue = watch('message') ?? '';
  const messageLength = messageValue.length;
  const administratorFallback = t('chat.administratorFallback');

  const {
    data: recipients,
    isLoading: isRecipientsLoading,
    isError: isRecipientsError
  } = useQuery({
    queryKey: ['user', 'my-chat-recipients'],
    queryFn: async () => {
      const envelope = await userRepository.getMyChatRecipients();
      return envelope.data as DspChatAdminContact[];
    },
    enabled: isOpen,
    staleTime: 5 * 60_000,
    retry: false
  });

  useEffect(() => {
    setHasSavedDraft(readDspNewMessageDraft(userId) !== null);
  }, [userId]);

  useLayoutEffect(() => {
    if (!isOpen) {
      reset({ subject: '', message: '' });
      setSelectedRecipientIds([]);
      setAttachedFile(null);
      setShowRecipientError(false);
      setIsDeleteDraftOpen(false);
      draftRestoredRef.current = false;
    }
  }, [isOpen, reset]);

  useEffect(() => {
    if (!isOpen || draftRestoredRef.current || isRecipientsLoading) {
      return;
    }

    const draft = readDspNewMessageDraft(userId);
    draftRestoredRef.current = true;

    if (!draft) {
      setHasSavedDraft(false);
      return;
    }

    reset({
      subject: draft.subject,
      message: draft.message
    });

    const validRecipientIds = recipients?.length
      ? draft.recipientIds.filter((id) =>
          recipients.some((recipient) => recipient.id === id)
        )
      : draft.recipientIds;

    setSelectedRecipientIds(validRecipientIds);
    setHasSavedDraft(true);
  }, [isOpen, isRecipientsLoading, recipients, reset, userId]);

  const selectedRecipients = (recipients ?? []).filter((recipient) =>
    selectedRecipientIds.includes(recipient.id)
  );

  const toggleRecipient = useCallback((recipientId: string) => {
    setShowRecipientError(false);
    setSelectedRecipientIds((prev) =>
      prev.includes(recipientId)
        ? prev.filter((id) => id !== recipientId)
        : [...prev, recipientId]
    );
  }, []);

  const canSend =
    selectedRecipients.length > 0 && !isRecipientsLoading && !isRecipientsError;

  const handleSaveDraft = async () => {
    const { subject, message } = getValues();
    const draft: DspNewMessageDraft = {
      subject: subject ?? '',
      message: message ?? '',
      recipientIds: selectedRecipientIds
    };

    if (!hasDspNewMessageDraftContent(draft)) {
      showToast(t('toast.addRecipientSubjectOrMessage'), 'WARNING');
      return;
    }

    try {
      setIsSavingDraft(true);
      writeDspNewMessageDraft(draft, userId);
      setHasSavedDraft(true);
      onDraftChange?.(true);
      showToast(t('toast.draftSaved'), 'SUCCESS');
      onClose();
    } catch {
      showToast(t('toast.unableToSaveDraft'), 'ERROR');
    } finally {
      setIsSavingDraft(false);
    }
  };

  const handleDeleteDraft = () => {
    clearDspNewMessageDraft(userId);
    setHasSavedDraft(false);
    onDraftChange?.(false);
    reset({ subject: '', message: '' });
    setSelectedRecipientIds([]);
    setAttachedFile(null);
    setShowRecipientError(false);
    setIsDeleteDraftOpen(false);
    showToast(t('toast.draftDeleted'), 'SUCCESS');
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

  const onSubmit = async (values: DspNewMessageFormValues) => {
    if (!selectedRecipients.length) {
      setShowRecipientError(true);
      return;
    }

    try {
      setIsSending(true);
      const participantIds = selectedRecipients.map(
        (recipient) => recipient.id
      );
      const threadData: CreateThreadDto = {
        title: values.subject,
        message: values.message,
        participantIds,
        forceNew: true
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
      clearDspNewMessageDraft(userId);
      setHasSavedDraft(false);
      onDraftChange?.(false);
      reset();
      setSelectedRecipientIds([]);
      setAttachedFile(null);
      setShowRecipientError(false);
      onClose();
      onSent?.();
      onCreated?.({
        result,
        selectedRecipients,
        conversationName: values.subject?.trim() || undefined
      });
    } catch (error) {
      showToast(
        parseChatSendErrorMessage(error, t('toast.failedToCreateThread')),
        'ERROR'
      );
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
            {t('modals.newMessageTitle')}
          </p>
          <p className="text-xs font-normal leading-normal text-muted-foreground sm:text-sm">
            {t('modals.newMessageSubtitle')}
          </p>
        </div>
      </div>
      <div className={chatModalHeaderActionsClassName}>
        {hasSavedDraft ? (
          <button
            type="button"
            onClick={() => setIsDeleteDraftOpen(true)}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-red-600 bg-red-600 px-2.5 text-sm font-medium text-white transition-colors hover:bg-red-600/90 sm:px-3"
            aria-label={t('modals.deleteDraftAria')}
          >
            <Icon name="trash2" className="icon-wrapper h-4 w-4 text-white" />
            <span className={chatModalIconActionLabelClassName}>
              {t('modals.deleteDraft')}
            </span>
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => void handleSaveDraft()}
          disabled={isSavingDraft}
          className={chatModalIconActionClassName}
          aria-label={t('modals.saveDraft')}
        >
          <Icon
            name="bookmark"
            className="icon-wrapper h-4 w-4 text-muted-foreground"
          />
          <span className={chatModalIconActionLabelClassName}>
            {t('modals.saveDraft')}
          </span>
        </button>
        <button
          type="button"
          onClick={onClose}
          className={dspMessagesTokens.newMessageCloseButton}
          aria-label={t('modals.closeNewMessageAria')}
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
        {t('modals.recipientsSelected', { count: selectedRecipients.length })}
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
          type="submit"
          form="dsp-new-message-form"
          variant="filled"
          title={t('modals.sendMessage')}
          isDisabled={!canSend || isSending}
          isLoading={isSending}
          icon={
            <Icon
              name="sendplane"
              className="icon-wrapper h-4 w-4 text-white"
            />
          }
          isIconFirst
          className={clsx(chatModalPrimaryButtonClassName, 'sm:min-w-[160px]!')}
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
      parentClassName={chatModalOverlayClassName}
      className={chatComposeModalShellClassName}
      parentTitleClassName={chatModalTitleClassName}
      contentClassName={chatModalContentClassName}
      footer={modalFooter}
      footerClassName={chatModalFooterClassName}
    >
      <form
        id="dsp-new-message-form"
        onSubmit={handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
      >
        {showRecipientError ? (
          <p className="text-sm text-red-600 dark:text-red-400">
            {t('modals.selectRecipientError')}
          </p>
        ) : null}

        <div>
          <label className="mb-2 block text-base font-semibold text-grey500 sm:text-lg">
            {t('modals.toLabel')}
            <span className="text-red-500">*</span>
          </label>

          {selectedRecipients.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2">
              {selectedRecipients.map((recipient) => {
                const displayName = recipientDisplayName(
                  recipient,
                  administratorFallback
                );
                return (
                  <div
                    key={recipient.id}
                    className={chatSelectedUserChipClassName}
                  >
                    <span className="text-sm font-medium text-foreground">
                      {displayName}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleRecipient(recipient.id)}
                      className={chatSelectedUserChipRemoveClassName}
                      aria-label={t('modals.removeUserAria', {
                        name: displayName
                      })}
                    >
                      <Icon
                        name="close"
                        className="icon-wrapper h-3 w-3 text-muted-foreground"
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <div className={chatUserListContainerClassName}>
            {isRecipientsLoading ? (
              <DspRecipientListSkeleton count={4} />
            ) : isRecipientsError || !recipients?.length ? (
              <div className="text-center text-sm text-red-600 dark:text-red-400">
                {t('toast.unableToLoadAdministrators')}
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {recipients.map((recipient) => {
                  const isSelected = selectedRecipientIds.includes(
                    recipient.id
                  );
                  const name = recipientDisplayName(
                    recipient,
                    administratorFallback
                  );
                  return (
                    <li key={recipient.id}>
                      <ChatUserSelectRow
                        name={name}
                        role={recipient.role?.name ?? administratorFallback}
                        email={recipient.email}
                        firstName={recipient.firstName ?? name}
                        lastName={recipient.lastName ?? ''}
                        isSelected={isSelected}
                        onClick={() => toggleRecipient(recipient.id)}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="flex items-start">
            <Icon
              name="info"
              className="icon-wrapper mr-1.5 mt-0.5 h-3.5 w-3.5 shrink-0 text-dsp-link"
            />
            <p className="w-full text-xs leading-relaxed text-muted-foreground">
              {t('modals.recipientHint')}
            </p>
          </div>
        </div>

        <InputField
          label={t('modals.subjectLabel')}
          placeholder={t('modals.subjectPlaceholder')}
          isRequired
          register={register}
          name="subject"
          type="text"
          error={errors.subject?.message}
        />

        <div>
          <label className="fieldLabelRG">
            {t('modals.messageLabel')}
            <span className="text-red-500 ml-1">*</span>
          </label>

          {attachedFile ? (
            <div className="flex items-center justify-between gap-[12px] bg-white border border-mediumDarkBorder rounded-lg py-2 px-3 pr-2 mb-[10px] dark:bg-base500 dark:border-base200">
              <div className="flex w-full items-center gap-2">
                <Icon
                  name="paperclip"
                  className="size-5 shrink-0 stroke-grey500"
                />
                <span className="truncate text-[12px] text-grey500 max-w-xs">
                  {attachedFile.name}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAttachedFile(null)}
                className="inline-flex size-6 cursor-pointer"
                aria-label={t('modals.removeAttachmentAria')}
              >
                <Icon
                  name="x"
                  strokeWidth="2"
                  className="size-full rounded-full p-0.75 stroke-red-600 hover:bg-red-600/5"
                />
              </button>
            </div>
          ) : null}

          <div className="relative rounded-[8px] py-[6px] px-[10px] border border-mediumDarkBorder dark:border-base200 dark:bg-base500">
            <textarea
              {...register('message')}
              placeholder={t('modals.messagePlaceholder')}
              maxLength={MESSAGE_MAX_LENGTH}
              rows={4}
              className="textareaRG resize-none border-none rounded-none! p-0!"
            />
            <div className="flex items-center justify-between">
              <div className="relative">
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
                    'size-[26px] bg-grey100 rounded-[4px] dark:bg-base500 dark:border dark:border-base200',
                    dspMessagesTokens.composerIcon
                  )}
                  aria-label={t('modals.attachFileAria')}
                >
                  <Icon
                    name="paperclip"
                    strokeWidth="2"
                    className="size-full p-1.25 stroke-base50"
                  />
                </button>
              </div>
              <p className="text-[12px] text-grey400">
                {messageLength} / {MESSAGE_MAX_LENGTH}
              </p>
            </div>
          </div>
          {errors.message?.message ? (
            <p className="mt-1.5 text-xs text-red-500">
              {errors.message.message}
            </p>
          ) : null}
        </div>
      </form>

      <ConfirmationModal
        isOpen={isDeleteDraftOpen}
        onClose={() => setIsDeleteDraftOpen(false)}
        onConfirm={handleDeleteDraft}
        title={t('modals.deleteDraftTitle')}
        description={t('modals.deleteDraftDescription')}
        confirmButtonText={t('modals.deleteDraftConfirm')}
        cancelButtonText={t('modals.keepDraft')}
        confirmButtonVariant="danger"
        iconName="delete"
        iconContainerClassName="bg-red-50 dark:bg-red-900/40"
        iconClassName="icon-wrapper w-6 h-6 text-red"
        parentClassName="z-[110]"
      />
    </Modal>
  );
};

export default DspNewMessageModal;
