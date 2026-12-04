import { useEffect, useMemo, useRef, useState } from 'react';

import { supportTicketsRepository } from '@api/repositories/supportTickets';
import {
  useAddSupportTicketInternalNote,
  useAddSupportTicketMessage,
  useClaimSupportTicket,
  useRemoveSupportTicketAttachment,
  useSupportTicketAssignees,
  useSupportTicketDetail,
  useUpdateSupportTicket,
  useUploadSupportTicketAttachments
} from '@api/supportTickets';
import HelpChatMarkdown from '@features/help-chat/components/HelpChatMarkdown';
import { formatDateTime12Hour } from '@helper/dateUtils';
import usePermission from '@hooks/usePermission';
import Button from '@lib/Common/Button';
import DeleteModal from '@lib/Common/DeleteModal';
import { Icon } from '@lib/Common/Icon';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import { showCustomToast } from '@lib/Common/Toast';
import Tooltip from '@lib/Common/Tooltip';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';

import { AssignSupportTicketModal } from './components/AssignSupportTicketModal';
import { CloseResolveTicketModal } from './components/CloseResolveTicketModal';
import { SupportTicketAttachmentPreviewModal } from './components/SupportTicketAttachmentPreviewModal';
import {
  SupportTicketAccountDeletionBadge,
  SupportTicketPriorityBadge,
  SupportTicketStatusBadge
} from './components/SupportTicketBadge';
import { SupportTicketComposerAttach } from './components/SupportTicketComposerAttach';
import { SupportTicketDescriptionAttachments } from './components/SupportTicketDescriptionAttachments';
import { SupportTicketDetailPageBoundary } from './components/SupportTicketDetailPageBoundary';
import { SupportTicketHelpChatTranscript } from './components/SupportTicketHelpChatTranscript';
import { SupportTicketMessageAttachments } from './components/SupportTicketMessageAttachments';
import { SupportTicketSectionBoundary } from './components/SupportTicketSectionBoundary';
import {
  SupportTicketAvatar,
  SupportTicketUserChip
} from './components/SupportTicketUserChip';
import { useSupportTicketFileDrop } from './hooks/useSupportTicketFileDrop';
import { buildAssigneeOptions } from './utils/assignee';
import { canAssignSupportTickets } from './utils/canAssign';
import {
  CATEGORY_LABELS,
  CLASSIFICATION_LABELS,
  isAccountDeletionTicket,
  isHelpChatEscalationSummaryBody,
  PRIORITY_LABELS,
  SOURCE_LABELS,
  SUPPORT_TICKET_CONCLUDING_STATUSES,
  STATUS_LABELS,
  TEAM_LABELS,
  toDisplayDescription,
  toDisplaySubject,
  type SupportTicketConcludingStatus
} from './utils/display';
import {
  formatSupportTicketEventActorLabel,
  formatSupportTicketEventMessage
} from './utils/events';
import { normalizeSupportTicketDetail } from './utils/normalizeTicketDetail';
import { getSupportTicketListPath } from './utils/paths';
import { isSupportTicketRequester } from './utils/roles';
import {
  supportTicketAccent,
  supportTicketActivityScrollClass,
  supportTicketBackButtonClass,
  supportTicketEmptyPillClass,
  supportTicketLink,
  supportTicketMessageSurface,
  supportTicketMetaText,
  supportTicketNoteSurface,
  supportTicketOutlineButtonClass,
  supportTicketOwnMessageSurface,
  supportTicketPanelClass,
  supportTicketSectionLabel,
  supportTicketSidebarDropZoneClass,
  supportTicketSidebarScrollClass,
  supportTicketTabClass,
  supportTicketTabScrollClass,
  supportTicketText,
  supportTicketTextareaClass,
  supportTicketTextMuted,
  supportTicketTimelineClass,
  supportTicketTimelineDotClass
} from './utils/ui';

import type {
  SupportTicketAttachment,
  SupportTicketCategory,
  SupportTicketPriority,
  SupportTicketStatus
} from '@api/types/supportTickets.dto';

const SIDEBAR_LIST_PREVIEW_COUNT = 5;

/**
 * Route entry for `/dsp/my-tickets/:id` and `/admin/support-tickets/:id`.
 * Anything the page body throws that the per-section boundaries do not catch
 * stays on this page (with Back and Retry) instead of replacing it with the
 * route's "Something went wrong" screen (#1071).
 */
export const SupportTicketDetailView = () => {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const user = useAppSelector(currentUser);
  const [retryCount, setRetryCount] = useState(0);
  const resetKey = `${id}:${retryCount}`;

  return (
    <SupportTicketDetailPageBoundary
      resetKey={resetKey}
      onBack={() => navigate(getSupportTicketListPath(user?.role?.slug))}
      onRetry={() => setRetryCount((count) => count + 1)}
    >
      <SupportTicketDetailContent key={resetKey} />
    </SupportTicketDetailPageBoundary>
  );
};

const SupportTicketDetailContent = () => {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation(['supportTickets', 'common']);
  const { canEdit, canDelete } = usePermission('SUPPORT_TICKETS');
  const user = useAppSelector(currentUser);
  const canAssign = canAssignSupportTickets(user?.role?.slug, canEdit);
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [concludeTargetStatus, setConcludeTargetStatus] =
    useState<SupportTicketConcludingStatus | null>(null);

  const [activeTab, setActiveTab] = useState<
    'conversation' | 'description' | 'helpChat' | 'internal'
  >(
    isSupportTicketRequester(user?.role?.slug) ? 'conversation' : 'description'
  );
  const [showAllActivity, setShowAllActivity] = useState(false);

  const { data: rawTicket, isLoading } = useSupportTicketDetail(id, true, {
    // Keep Conversation in sync with Help Chat live replies (and vice versa).
    refetchInterval: activeTab === 'conversation' ? 4_000 : false
  });
  // Coerce the payload to the DTO shape before rendering, so a missing or
  // mistyped field cannot crash the page to the error screen (#1071).
  const ticket = useMemo(
    () => (rawTicket ? normalizeSupportTicketDetail(rawTicket) : undefined),
    [rawTicket]
  );
  // Assignees on custom roles can change status on their tickets; full triage
  // (priority/category) and internal notes stay behind canEdit.
  const isAssignedToMe = Boolean(
    user?.id && ticket?.assignedTo?.id === user.id
  );
  const canChangeStatus = canEdit || isAssignedToMe;
  const updateMutation = useUpdateSupportTicket();
  const claimMutation = useClaimSupportTicket();
  const messageMutation = useAddSupportTicketMessage();
  const noteMutation = useAddSupportTicketInternalNote();
  const uploadAttachmentsMutation = useUploadSupportTicketAttachments();
  const removeAttachmentMutation = useRemoveSupportTicketAttachment();
  const { data: assignees = [], isLoading: isLoadingAssignees } =
    useSupportTicketAssignees(canAssign || assignModalOpen);
  const attachmentInputRef = useRef<HTMLInputElement | null>(null);

  const [replyBody, setReplyBody] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [pendingReplyFiles, setPendingReplyFiles] = useState<File[]>([]);
  const [pendingNoteFiles, setPendingNoteFiles] = useState<File[]>([]);
  const [previewAttachment, setPreviewAttachment] =
    useState<SupportTicketAttachment | null>(null);
  const [attachmentToRemove, setAttachmentToRemove] =
    useState<SupportTicketAttachment | null>(null);

  const isRequester = isSupportTicketRequester(user?.role?.slug);

  useEffect(() => {
    setShowAllActivity(false);
    // Requesters land on Conversation so they can keep talking to staff after
    // closing Help Chat (AI drawer ends the live session).
    setActiveTab(isRequester ? 'conversation' : 'description');
  }, [id, isRequester]);

  const hasHelpChat = Boolean(ticket?.helpChatSessionId);
  // Manual descriptions are typed by people, so markdown syntax there stays literal.
  const isAiDescription = ticket?.source === 'HELP_CHAT_ESCALATION';

  const conversationMessages = useMemo(
    () =>
      (ticket?.messages ?? []).filter(
        (message) =>
          !isHelpChatEscalationSummaryBody(message.body, ticket?.description)
      ),
    [ticket?.description, ticket?.messages]
  );

  // Conversation is for live support / real ticket replies. Help Chat
  // escalations with just an AI transcript still use Description + AI Chat for
  // staff, but DSP/CC requesters always get Conversation so they can message
  // admins from My Tickets after closing the Help Chat drawer.
  const isLiveSupportTicket = Boolean(ticket?.helpChatHandoffActive);
  const showConversationTab =
    isRequester || conversationMessages.length > 0 || isLiveSupportTicket;

  useEffect(() => {
    if (!showConversationTab && activeTab === 'conversation') {
      setActiveTab('description');
    }
  }, [activeTab, showConversationTab]);

  const ticketEventsNewestFirst = useMemo(
    () =>
      [...(ticket?.events ?? [])].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
    [ticket?.events]
  );
  const hasMoreActivity =
    (ticket?.events?.length ?? 0) > SIDEBAR_LIST_PREVIEW_COUNT;
  const visibleActivityEvents = useMemo(() => {
    if (showAllActivity || !hasMoreActivity) {
      return ticketEventsNewestFirst;
    }
    return ticketEventsNewestFirst.slice(0, SIDEBAR_LIST_PREVIEW_COUNT);
  }, [hasMoreActivity, showAllActivity, ticketEventsNewestFirst]);

  const ticketAttachmentsNewestFirst = useMemo(
    () =>
      [...(ticket?.attachments ?? [])].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
    [ticket?.attachments]
  );

  const canRemoveAttachment = (attachment: SupportTicketAttachment) =>
    canEdit ||
    canDelete ||
    (Boolean(user?.id) && attachment.uploadedBy?.id === user.id);

  const statusOptions = useMemo(
    () =>
      (Object.keys(STATUS_LABELS) as SupportTicketStatus[]).map((value) => ({
        label: t(`statuses.${value}`, { defaultValue: STATUS_LABELS[value] }),
        value
      })),
    [t]
  );

  const priorityOptions = useMemo(
    () =>
      (Object.keys(PRIORITY_LABELS) as SupportTicketPriority[]).map(
        (value) => ({
          label: t(`priorities.${value}`, {
            defaultValue: PRIORITY_LABELS[value]
          }),
          value
        })
      ),
    [t]
  );

  const categoryOptions = useMemo(
    () =>
      (Object.keys(CATEGORY_LABELS) as SupportTicketCategory[]).map(
        (value) => ({
          label: t(`categories.${value}`, {
            defaultValue: CATEGORY_LABELS[value]
          }),
          value
        })
      ),
    [t]
  );

  const assigneeOptions = useMemo(
    () =>
      buildAssigneeOptions(assignees, {
        currentUserId: user?.id,
        currentUserLabel: t('queue.you')
      }),
    [assignees, user?.id, t]
  );

  const handleStatusChange = async (option: OptionTypeGlobal | null) => {
    if (!ticket || !option?.value) return;
    const nextStatus = option.value as SupportTicketStatus;
    if (nextStatus === ticket.status) return;

    if (SUPPORT_TICKET_CONCLUDING_STATUSES.has(nextStatus)) {
      setConcludeTargetStatus(nextStatus as SupportTicketConcludingStatus);
      return;
    }

    try {
      await updateMutation.mutateAsync({
        id: ticket.id,
        payload: { status: nextStatus }
      });
      showCustomToast(t('detail.statusUpdated'), 'SUCCESS');
    } catch {
      showCustomToast(t('detail.updateError'), 'ERROR');
    }
  };

  const handleClaim = async () => {
    if (!ticket) return;
    try {
      await claimMutation.mutateAsync(ticket.id);
      showCustomToast(t('detail.claimSuccess'), 'SUCCESS');
    } catch (error) {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response
          ?.data?.message || t('detail.claimError');
      showCustomToast(message, 'ERROR');
    }
  };

  const handlePriorityChange = async (option: OptionTypeGlobal | null) => {
    if (!ticket || !option?.value) return;
    try {
      await updateMutation.mutateAsync({
        id: ticket.id,
        payload: { priority: option.value as SupportTicketPriority }
      });
      showCustomToast(t('detail.priorityUpdated'), 'SUCCESS');
    } catch {
      showCustomToast(t('detail.updateError'), 'ERROR');
    }
  };

  const handleCategoryChange = async (option: OptionTypeGlobal | null) => {
    if (!ticket || !option?.value) return;
    try {
      await updateMutation.mutateAsync({
        id: ticket.id,
        payload: { issueCategory: option.value as SupportTicketCategory }
      });
      showCustomToast(t('detail.categoryUpdated'), 'SUCCESS');
    } catch {
      showCustomToast(t('detail.updateError'), 'ERROR');
    }
  };

  const handleReply = async () => {
    if (!ticket) return;
    const body = replyBody.trim();
    const files = pendingReplyFiles;
    if (!body && files.length === 0) return;

    try {
      const message = await messageMutation.mutateAsync({
        id: ticket.id,
        body
      });
      if (files.length > 0) {
        await uploadAttachmentsMutation.mutateAsync({
          id: ticket.id,
          files,
          messageId: message.data.id
        });
      }
      setReplyBody('');
      setPendingReplyFiles([]);
      showCustomToast(t('detail.replySuccess'), 'SUCCESS');
    } catch {
      showCustomToast(t('detail.replyError'), 'ERROR');
    }
  };

  const handleInternalNote = async () => {
    if (!ticket) return;
    const body = noteBody.trim();
    const files = pendingNoteFiles;
    if (!body && files.length === 0) return;

    try {
      const note = await noteMutation.mutateAsync({
        id: ticket.id,
        body
      });
      if (files.length > 0) {
        await uploadAttachmentsMutation.mutateAsync({
          id: ticket.id,
          files,
          internalNoteId: note.data.id
        });
      }
      setNoteBody('');
      setPendingNoteFiles([]);
      showCustomToast(t('detail.noteSuccess'), 'SUCCESS');
    } catch {
      showCustomToast(t('detail.noteError'), 'ERROR');
    }
  };

  const handleUploadAttachments = async (files: File[] | FileList | null) => {
    if (!ticket || !files?.length) return;
    try {
      await uploadAttachmentsMutation.mutateAsync({
        id: ticket.id,
        files: Array.from(files)
      });
      showCustomToast(t('detail.attachmentUploadSuccess'), 'SUCCESS');
    } catch {
      showCustomToast(t('detail.attachmentUploadError'), 'ERROR');
    } finally {
      if (attachmentInputRef.current) {
        attachmentInputRef.current.value = '';
      }
    }
  };

  const { isDragOver: isSidebarDragOver, dropHandlers: sidebarDropHandlers } =
    useSupportTicketFileDrop({
      disabled: uploadAttachmentsMutation.isPending || !ticket,
      onFiles: (files) => {
        void handleUploadAttachments(files);
      }
    });

  const handleDownloadAttachment = async (
    attachment: SupportTicketAttachment
  ) => {
    if (!ticket) return;
    try {
      const { blob, filename } =
        await supportTicketsRepository.downloadAttachmentToBlob(
          ticket.id,
          attachment.id
        );
      const url = URL.createObjectURL(blob);
      try {
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download =
          filename !== 'download'
            ? filename
            : (attachment.originalFilename ?? 'attachment');
        anchor.rel = 'noopener';
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch {
      showCustomToast(t('detail.attachmentDownloadError'), 'ERROR');
    }
  };

  const handleRemoveAttachment = async () => {
    if (!ticket || !attachmentToRemove) return;
    try {
      await removeAttachmentMutation.mutateAsync({
        id: ticket.id,
        attachmentId: attachmentToRemove.id
      });
      if (previewAttachment?.id === attachmentToRemove.id) {
        setPreviewAttachment(null);
      }
      setAttachmentToRemove(null);
      showCustomToast(t('detail.attachmentRemoveSuccess'), 'SUCCESS');
    } catch {
      showCustomToast(t('detail.attachmentRemoveError'), 'ERROR');
    }
  };

  if (isLoading) {
    return (
      <div
        className={`flex flex-1 items-center justify-center p-8 ${supportTicketTextMuted}`}
      >
        {t('detail.loading')}
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8">
        <p className={supportTicketTextMuted}>{t('detail.notFound')}</p>
        <Button
          variant="outline"
          title={t('detail.backToQueue')}
          onClick={() => navigate(getSupportTicketListPath(user?.role?.slug))}
          icon={
            <Icon
              name="backarrow"
              className="icon-wrapper h-4 w-4 text-foreground"
            />
          }
          isIconFirst
          className={supportTicketOutlineButtonClass}
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6 p-4 md:p-6 xl:h-full xl:overflow-hidden">
      <SupportTicketSectionBoundary
        section="header"
        resetKey={rawTicket}
        fallback={
          <h1 className="text-2xl font-semibold tabular-nums text-dsp-cta dark:text-dsp-link">
            {ticket.ticketNumber}
          </h1>
        }
      >
      <div className="flex shrink-0 flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <button
            type="button"
            onClick={() => navigate(getSupportTicketListPath(user?.role?.slug))}
            className={supportTicketBackButtonClass}
          >
            <Icon
              name="backarrow"
              className="icon-wrapper h-4 w-4 shrink-0 text-current"
            />
            {t('detail.backToQueue')}
          </button>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tabular-nums text-dsp-cta dark:text-dsp-link">
              {ticket.ticketNumber}
            </h1>
            <SupportTicketStatusBadge status={ticket.status} />
            <SupportTicketPriorityBadge priority={ticket.priority} />
            {isAccountDeletionTicket(ticket) ? (
              <SupportTicketAccountDeletionBadge />
            ) : null}
          </div>
          <p
            className={`mt-2 line-clamp-2 text-lg font-medium ${supportTicketText}`}
            title={ticket.subject}
          >
            {toDisplaySubject(ticket.subject)}
          </p>
          <p className={`mt-1 text-sm ${supportTicketMetaText}`}>
            {t('detail.meta', {
              requester: ticket.requester?.name ?? '—',
              team: ticket.routedTeam
                ? t(`teams.${ticket.routedTeam}`, {
                    defaultValue: TEAM_LABELS[ticket.routedTeam]
                  })
                : '—',
              source: t(`sources.${ticket.source}`, {
                defaultValue: SOURCE_LABELS[ticket.source]
              }),
              created: formatDateTime12Hour(ticket.createdAt)
            })}
          </p>
        </div>

        {canAssign && (
          <div className="flex flex-wrap gap-2">
            {!ticket.assignedTo ? (
              <Tooltip
                content={<>{t('detail.claimTooltip')}</>}
                placement="bottom"
              >
                <span className="inline-block">
                  <Button
                    variant="filled"
                    title={t('detail.claim')}
                    onClick={() => void handleClaim()}
                    isLoading={claimMutation.isPending}
                    isDisabled={claimMutation.isPending}
                    icon={
                      <Icon
                        name="check"
                        strokeWidth="2"
                        className="icon-wrapper h-4 w-4 text-white"
                      />
                    }
                    isIconFirst
                    className="cursor-pointer rounded-xl"
                  />
                </span>
              </Tooltip>
            ) : null}
            <Button
              variant="outline"
              title={t('detail.assign')}
              onClick={() => setAssignModalOpen(true)}
              icon={
                <Icon
                  name="adduser"
                  className="icon-wrapper h-4 w-4 text-foreground"
                />
              }
              isIconFirst
              className={supportTicketOutlineButtonClass}
            />
          </div>
        )}
      </div>
      </SupportTicketSectionBoundary>

      <div className="grid min-h-0 grid-cols-1 gap-6 xl:flex-1 xl:grid-cols-[320px_1fr] xl:items-stretch xl:overflow-hidden">
        <div
          className={`space-y-4 p-4 ${supportTicketSidebarScrollClass} ${supportTicketPanelClass}`}
        >
          <SupportTicketSectionBoundary
            section="summary"
            resetKey={rawTicket}
            fallback={
              <p className={`text-sm ${supportTicketTextMuted}`}>
                {t('detail.sectionError')}
              </p>
            }
          >
          <h2 className={`text-sm font-semibold ${supportTicketText}`}>
            {t('detail.summary')}
          </h2>
          <dl className="space-y-3.5 text-sm">
            <div>
              <dt className={supportTicketSectionLabel}>
                {t('detail.assignee')}
              </dt>
              <dd className="mt-1.5">
                {ticket.assignedTo?.name ? (
                  <SupportTicketUserChip name={ticket.assignedTo.name} />
                ) : (
                  <span className={supportTicketEmptyPillClass}>
                    {t('queue.unassigned')}
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className={supportTicketSectionLabel}>
                {t('detail.requester')}
              </dt>
              <dd className="mt-1.5">
                <SupportTicketUserChip name={ticket.requester?.name} />
              </dd>
            </div>
            {ticket.classification ? (
              <div>
                <dt className={supportTicketSectionLabel}>
                  {t('detail.classification')}
                </dt>
                <dd
                  className={`mt-1.5 text-sm font-medium ${supportTicketText}`}
                >
                  {t(`classifications.${ticket.classification}`, {
                    defaultValue:
                      CLASSIFICATION_LABELS[ticket.classification] ??
                      ticket.classification
                  })}
                </dd>
              </div>
            ) : null}
            {ticket.githubIssueUrl ? (
              <div>
                <dt className={supportTicketSectionLabel}>
                  {t('detail.githubIssue')}
                </dt>
                <dd className="mt-1.5 space-y-1">
                  <a
                    href={ticket.githubIssueUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-1.5 text-sm font-semibold underline-offset-2 hover:underline ${supportTicketAccent}`}
                  >
                    <Icon
                      name="supportticket"
                      className="icon-wrapper h-3.5 w-3.5 text-current"
                    />
                    {ticket.githubIssueNumber
                      ? `#${ticket.githubIssueNumber}`
                      : t('detail.githubIssue')}
                  </a>
                  <a
                    href={ticket.githubIssueUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`block break-all text-xs underline-offset-2 hover:underline ${supportTicketTextMuted}`}
                    title={ticket.githubIssueUrl}
                  >
                    {ticket.githubIssueUrl}
                  </a>
                </dd>
              </div>
            ) : null}
            {ticket.conclusion?.trim() ? (
              <div>
                <dt className={supportTicketSectionLabel}>
                  {t('detail.conclusion')}
                </dt>
                <dd
                  className={`mt-1.5 whitespace-pre-wrap text-sm ${supportTicketText}`}
                >
                  {ticket.conclusion}
                </dd>
              </div>
            ) : null}
          </dl>
          </SupportTicketSectionBoundary>

          <SupportTicketSectionBoundary
            section="sidebar-attachments"
            resetKey={rawTicket}
            fallback={
              <p
                className={`border-t border-border pt-4 text-sm ${supportTicketTextMuted}`}
              >
                {t('detail.sectionError')}
              </p>
            }
          >
          <div className="border-t border-border pt-4">
            <div className="mb-2 flex items-center justify-between gap-3">
              <h3 className={`text-sm font-semibold ${supportTicketText}`}>
                {t('detail.attachments')}
              </h3>
              {ticketAttachmentsNewestFirst.length > 0 ? (
                <span className={`text-xs ${supportTicketTextMuted}`}>
                  {t('detail.attachmentCount', {
                    count: ticketAttachmentsNewestFirst.length
                  })}
                </span>
              ) : null}
            </div>
            <input
              ref={attachmentInputRef}
              type="file"
              multiple
              className="hidden"
              disabled={uploadAttachmentsMutation.isPending}
              onChange={(event) =>
                void handleUploadAttachments(event.target.files)
              }
            />
            <div
              role="button"
              tabIndex={uploadAttachmentsMutation.isPending ? -1 : 0}
              aria-label={t('detail.uploadAttachments')}
              aria-disabled={uploadAttachmentsMutation.isPending}
              className={clsx(
                supportTicketSidebarDropZoneClass(isSidebarDragOver),
                uploadAttachmentsMutation.isPending &&
                  'pointer-events-none opacity-60'
              )}
              onClick={() => {
                if (!uploadAttachmentsMutation.isPending) {
                  attachmentInputRef.current?.click();
                }
              }}
              onKeyDown={(event) => {
                if (
                  (event.key === 'Enter' || event.key === ' ') &&
                  !uploadAttachmentsMutation.isPending
                ) {
                  event.preventDefault();
                  attachmentInputRef.current?.click();
                }
              }}
              {...sidebarDropHandlers}
            >
              <span className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-dsp-cta/10 text-dsp-cta dark:bg-dsp-link/12 dark:text-dsp-link">
                <Icon
                  name="upload"
                  className="icon-wrapper h-5 w-5 text-current"
                />
              </span>
              <p className={supportTicketText}>
                {t('detail.dragDropAttachments')}{' '}
                <span className={supportTicketLink}>
                  {t('detail.chooseFiles')}
                </span>
              </p>
            </div>
            <p className={`mt-2 text-xs ${supportTicketTextMuted}`}>
              {t('detail.attachmentsInDescriptionHint')}
            </p>
          </div>
          </SupportTicketSectionBoundary>

          {(canChangeStatus || canEdit) && (
            <SupportTicketSectionBoundary
              section="triage"
              resetKey={rawTicket}
              fallback={
                <p
                  className={`border-t border-border pt-4 text-sm ${supportTicketTextMuted}`}
                >
                  {t('detail.sectionError')}
                </p>
              }
            >
            <div className="space-y-3 border-t border-border pt-4">
              {canChangeStatus && (
                <Select
                  label={t('detail.status')}
                  name="status"
                  value={
                    statusOptions.find((opt) => opt.value === ticket.status) ??
                    null
                  }
                  onChange={(option) => {
                    const selected = Array.isArray(option) ? option[0] : option;
                    void handleStatusChange(selected);
                  }}
                  options={statusOptions}
                  portalRootId
                />
              )}
              {canEdit && (
                <>
                  <Select
                    label={t('detail.priority')}
                    name="priority"
                    value={
                      priorityOptions.find(
                        (opt) => opt.value === ticket.priority
                      ) ?? null
                    }
                    onChange={(option) => {
                      const selected = Array.isArray(option)
                        ? option[0]
                        : option;
                      void handlePriorityChange(selected);
                    }}
                    options={priorityOptions}
                    portalRootId
                  />
                  <Select
                    label={t('detail.category')}
                    name="category"
                    value={
                      categoryOptions.find(
                        (opt) => opt.value === ticket.issueCategory
                      ) ?? null
                    }
                    onChange={(option) => {
                      const selected = Array.isArray(option)
                        ? option[0]
                        : option;
                      void handleCategoryChange(selected);
                    }}
                    options={categoryOptions}
                    portalRootId
                  />
                </>
              )}
            </div>
            </SupportTicketSectionBoundary>
          )}

          {ticketEventsNewestFirst.length > 0 && (
            <SupportTicketSectionBoundary
              section="activity"
              resetKey={rawTicket}
              fallback={
                <p
                  className={`border-t border-border pt-4 text-sm ${supportTicketTextMuted}`}
                >
                  {t('detail.sectionError')}
                </p>
              }
            >
            <div className="border-t border-border pt-4">
              <h3 className={`mb-3 text-sm font-semibold ${supportTicketText}`}>
                {t('detail.activity')}
              </h3>
              <div
                className={clsx(
                  showAllActivity && supportTicketActivityScrollClass
                )}
              >
                <div className={supportTicketTimelineClass}>
                  {visibleActivityEvents.map((event) => (
                    <div
                      key={event.id}
                      className={`relative text-xs ${supportTicketTextMuted}`}
                    >
                      <span
                        aria-hidden
                        className={supportTicketTimelineDotClass}
                      />
                      <p className={supportTicketText}>
                        {formatSupportTicketEventMessage(
                          event,
                          t,
                          ticket.ticketNumber
                        )}
                      </p>
                      <p className="mt-0.5 font-medium text-dsp-cta dark:text-dsp-link">
                        {formatSupportTicketEventActorLabel(event, t)}
                      </p>
                      <p className="mt-0.5">
                        {formatDateTime12Hour(event.createdAt)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
              {hasMoreActivity ? (
                <button
                  type="button"
                  className={`mt-3 cursor-pointer text-xs ${supportTicketAccent}`}
                  onClick={() => setShowAllActivity((current) => !current)}
                >
                  {showAllActivity
                    ? t('detail.showLessActivity')
                    : t('detail.viewAllActivity', {
                        count: ticketEventsNewestFirst.length
                      })}
                </button>
              ) : null}
            </div>
            </SupportTicketSectionBoundary>
          )}
        </div>

        <div
          className={`flex min-h-0 flex-col xl:min-h-0 xl:overflow-hidden ${supportTicketPanelClass}`}
        >
          <div className="flex shrink-0 flex-wrap gap-1 border-b border-border px-2 dark:border-border/80">
            <button
              type="button"
              onClick={() => setActiveTab('description')}
              className={clsx(
                '-mb-px px-4 py-3 text-sm font-medium',
                supportTicketTabClass(activeTab === 'description')
              )}
            >
              {t('detail.description')}
            </button>
            {showConversationTab && (
              <button
                type="button"
                onClick={() => setActiveTab('conversation')}
                className={clsx(
                  '-mb-px px-4 py-3 text-sm font-medium',
                  supportTicketTabClass(activeTab === 'conversation')
                )}
              >
                {t('detail.conversation')}
              </button>
            )}
            {hasHelpChat && (
              <button
                type="button"
                onClick={() => setActiveTab('helpChat')}
                className={clsx(
                  '-mb-px px-4 py-3 text-sm font-medium',
                  supportTicketTabClass(activeTab === 'helpChat')
                )}
              >
                {t('detail.helpChat')}
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={() => setActiveTab('internal')}
                className={clsx(
                  '-mb-px px-4 py-3 text-sm font-medium',
                  supportTicketTabClass(activeTab === 'internal')
                )}
              >
                {t('detail.internalNotes')}
              </button>
            )}
          </div>

          <div className="flex min-h-0 flex-1 flex-col p-4 xl:overflow-hidden">
            {activeTab === 'conversation' && showConversationTab ? (
              <div className="flex min-h-0 flex-1 flex-col gap-4">
                <div
                  className={clsx(
                    'space-y-4',
                    'flex-1',
                    supportTicketTabScrollClass
                  )}
                >
                  {conversationMessages.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border bg-surface-secondary/30 px-4 py-8 text-center dark:border-border/70">
                      <p className={`text-sm ${supportTicketTextMuted}`}>
                        {hasHelpChat
                          ? t('detail.conversationEmptyHelpChat')
                          : t('detail.conversationEmpty')}
                      </p>
                    </div>
                  ) : null}
                  <SupportTicketSectionBoundary
                    section="conversation"
                    resetKey={rawTicket}
                    fallback={
                      <p className={`text-sm ${supportTicketTextMuted}`}>
                        {t('detail.sectionError')}
                      </p>
                    }
                  >
                  {conversationMessages.map((message) => {
                    const authorName =
                      message.author?.name ?? t('detail.unknownUser');
                    const isOwnMessage =
                      Boolean(user?.id) && message.author?.id === user.id;

                    return (
                      <div
                        key={message.id}
                        className={
                          isOwnMessage
                            ? supportTicketOwnMessageSurface
                            : supportTicketMessageSurface
                        }
                      >
                        <div className="mb-2 flex items-center gap-2.5">
                          <SupportTicketAvatar name={authorName} />
                          <span
                            className={`text-xs font-semibold ${supportTicketText}`}
                          >
                            {authorName}
                          </span>
                          <span
                            className={`ml-auto text-xs ${supportTicketTextMuted}`}
                          >
                            {formatDateTime12Hour(message.createdAt)}
                          </span>
                        </div>
                        {message.body?.trim() ? (
                          <p
                            className={`whitespace-pre-wrap text-sm leading-relaxed ${supportTicketText}`}
                          >
                            {message.body}
                          </p>
                        ) : null}
                        <SupportTicketMessageAttachments
                          attachments={message.attachments ?? []}
                          onPreview={setPreviewAttachment}
                        />
                      </div>
                    );
                  })}
                  </SupportTicketSectionBoundary>
                </div>

                <div className="shrink-0 border-t border-border pt-4">
                  <SupportTicketSectionBoundary
                    section="reply-composer"
                    resetKey={ticket.id}
                    fallback={
                      <p className={`text-sm ${supportTicketTextMuted}`}>
                        {t('detail.sectionError')}
                      </p>
                    }
                  >
                  <SupportTicketComposerAttach
                    pendingFiles={pendingReplyFiles}
                    disabled={
                      messageMutation.isPending ||
                      uploadAttachmentsMutation.isPending
                    }
                    onFilesSelected={(fileList) => {
                      if (!fileList?.length) return;
                      setPendingReplyFiles((current) =>
                        [...current, ...Array.from(fileList)].slice(0, 10)
                      );
                    }}
                    onRemoveFile={(index) =>
                      setPendingReplyFiles((current) =>
                        current.filter((_, i) => i !== index)
                      )
                    }
                  >
                    <textarea
                      value={replyBody}
                      onChange={(event) => setReplyBody(event.target.value)}
                      rows={4}
                      placeholder={t('detail.replyPlaceholder')}
                      className={supportTicketTextareaClass}
                      disabled={
                        messageMutation.isPending ||
                        uploadAttachmentsMutation.isPending
                      }
                    />
                  </SupportTicketComposerAttach>
                  <div className="mt-3 flex justify-end">
                    <Button
                      variant="filled"
                      title={t('detail.sendReply')}
                      onClick={() => void handleReply()}
                      icon={
                        <Icon
                          name="sendplane"
                          className="icon-wrapper h-4 w-4 text-white"
                        />
                      }
                      isIconFirst
                      isLoading={
                        messageMutation.isPending ||
                        (uploadAttachmentsMutation.isPending &&
                          pendingReplyFiles.length > 0)
                      }
                      isDisabled={
                        (!replyBody.trim() && pendingReplyFiles.length === 0) ||
                        messageMutation.isPending ||
                        uploadAttachmentsMutation.isPending
                      }
                      className="rounded-xl"
                    />
                  </div>
                  </SupportTicketSectionBoundary>
                </div>
              </div>
            ) : null}

            {activeTab === 'description' ? (
              <div className="flex max-h-[calc(100dvh-12rem)] min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-surface-secondary/40 p-4 shadow-sm xl:max-h-full dark:border-border/80">
                <div
                  className={clsx(
                    'min-h-0 flex-1 space-y-4',
                    supportTicketTabScrollClass
                  )}
                >
                  <div
                    className={clsx(
                      'text-sm leading-relaxed',
                      !isAiDescription && 'whitespace-pre-wrap',
                      supportTicketText
                    )}
                  >
                    {!ticket.description?.trim() ? (
                      t('detail.noDescription')
                    ) : isAiDescription ? (
                      <SupportTicketSectionBoundary
                        section="description-markdown"
                        resetKey={ticket.description}
                        fallback={
                          <p className="whitespace-pre-wrap">
                            {ticket.description}
                          </p>
                        }
                      >
                        <HelpChatMarkdown
                          content={toDisplayDescription(ticket.description)}
                          variant="document"
                        />
                      </SupportTicketSectionBoundary>
                    ) : (
                      ticket.description
                    )}
                  </div>
                  {ticket.escalationReason ? (
                    <p
                      className={`border-t border-border pt-3 text-xs dark:border-border/80 ${supportTicketTextMuted}`}
                    >
                      {t('detail.escalationReason')}: {ticket.escalationReason}
                    </p>
                  ) : null}
                  {ticket.conclusion?.trim() ? (
                    <div
                      className={`border-t border-border pt-3 dark:border-border/80`}
                    >
                      <p
                        className={`text-xs font-medium ${supportTicketSectionLabel}`}
                      >
                        {t('detail.conclusion')}
                      </p>
                      <p
                        className={`mt-1.5 whitespace-pre-wrap text-sm ${supportTicketText}`}
                      >
                        {ticket.conclusion}
                      </p>
                    </div>
                  ) : null}
                  <SupportTicketSectionBoundary
                    section="description-attachments"
                    resetKey={rawTicket}
                    fallback={
                      <p className={`text-sm ${supportTicketTextMuted}`}>
                        {t('detail.sectionError')}
                      </p>
                    }
                  >
                    <SupportTicketDescriptionAttachments
                      ticketId={ticket.id}
                      attachments={ticketAttachmentsNewestFirst}
                      canRemove={canRemoveAttachment}
                      onPreview={setPreviewAttachment}
                      onDownload={(attachment) =>
                        void handleDownloadAttachment(attachment)
                      }
                      onRemove={setAttachmentToRemove}
                    />
                  </SupportTicketSectionBoundary>
                </div>
              </div>
            ) : null}

            {activeTab === 'helpChat' ? (
              <SupportTicketSectionBoundary
                section="help-chat-transcript"
                resetKey={ticket.id}
                fallback={
                  <p
                    className={`rounded-xl border border-border px-4 py-10 text-center text-sm ${supportTicketTextMuted}`}
                  >
                    {t('detail.helpChatError')}
                  </p>
                }
              >
                <SupportTicketHelpChatTranscript
                  ticketId={ticket.id}
                  enabled={hasHelpChat && activeTab === 'helpChat'}
                />
              </SupportTicketSectionBoundary>
            ) : null}

            {activeTab === 'internal' ? (
              <div className="flex min-h-0 flex-1 flex-col gap-4">
                <div
                  className={clsx(
                    'space-y-4',
                    'flex-1',
                    supportTicketTabScrollClass
                  )}
                >
                  <SupportTicketSectionBoundary
                    section="internal-notes"
                    resetKey={rawTicket}
                    fallback={
                      <p className={`text-sm ${supportTicketTextMuted}`}>
                        {t('detail.sectionError')}
                      </p>
                    }
                  >
                  {(ticket.internalNotes ?? []).map((note) => {
                    const authorName =
                      note.author?.name ?? t('detail.unknownUser');

                    return (
                      <div key={note.id} className={supportTicketNoteSurface}>
                        <div className="mb-2 flex items-center gap-2.5">
                          <SupportTicketAvatar name={authorName} />
                          <span
                            className={`text-xs font-semibold ${supportTicketText}`}
                          >
                            {authorName}
                          </span>
                          <span
                            className={`ml-auto text-xs ${supportTicketTextMuted}`}
                          >
                            {formatDateTime12Hour(note.createdAt)}
                          </span>
                        </div>
                        {note.body?.trim() ? (
                          <p
                            className={`whitespace-pre-wrap text-sm leading-relaxed ${supportTicketText}`}
                          >
                            {note.body}
                          </p>
                        ) : null}
                        <SupportTicketMessageAttachments
                          attachments={note.attachments ?? []}
                          onPreview={setPreviewAttachment}
                        />
                      </div>
                    );
                  })}
                  </SupportTicketSectionBoundary>
                </div>

                <div className="shrink-0 border-t border-border pt-4">
                  <SupportTicketSectionBoundary
                    section="internal-note-composer"
                    resetKey={ticket.id}
                    fallback={
                      <p className={`text-sm ${supportTicketTextMuted}`}>
                        {t('detail.sectionError')}
                      </p>
                    }
                  >
                  <SupportTicketComposerAttach
                    pendingFiles={pendingNoteFiles}
                    disabled={
                      noteMutation.isPending ||
                      uploadAttachmentsMutation.isPending
                    }
                    onFilesSelected={(fileList) => {
                      if (!fileList?.length) return;
                      setPendingNoteFiles((current) =>
                        [...current, ...Array.from(fileList)].slice(0, 10)
                      );
                    }}
                    onRemoveFile={(index) =>
                      setPendingNoteFiles((current) =>
                        current.filter((_, i) => i !== index)
                      )
                    }
                  >
                    <textarea
                      value={noteBody}
                      onChange={(event) => setNoteBody(event.target.value)}
                      rows={4}
                      placeholder={t('detail.internalNotePlaceholder')}
                      className={supportTicketTextareaClass}
                      disabled={
                        noteMutation.isPending ||
                        uploadAttachmentsMutation.isPending
                      }
                    />
                  </SupportTicketComposerAttach>
                  <div className="mt-3 flex justify-end">
                    <Button
                      variant="filled"
                      title={t('detail.addInternalNote')}
                      onClick={() => void handleInternalNote()}
                      icon={
                        <Icon
                          name="message"
                          className="icon-wrapper h-4 w-4 text-white"
                        />
                      }
                      isIconFirst
                      isLoading={
                        noteMutation.isPending ||
                        (uploadAttachmentsMutation.isPending &&
                          pendingNoteFiles.length > 0)
                      }
                      isDisabled={
                        (!noteBody.trim() && pendingNoteFiles.length === 0) ||
                        noteMutation.isPending ||
                        uploadAttachmentsMutation.isPending
                      }
                      className="rounded-xl"
                    />
                  </div>
                  </SupportTicketSectionBoundary>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <SupportTicketSectionBoundary
        section="modals"
        resetKey={rawTicket}
        fallback={null}
      >
      <SupportTicketAttachmentPreviewModal
        ticketId={ticket.id}
        attachment={previewAttachment}
        isOpen={previewAttachment !== null}
        onClose={() => setPreviewAttachment(null)}
      />

      <DeleteModal
        isOpen={attachmentToRemove !== null}
        onClose={() => setAttachmentToRemove(null)}
        onConfirm={() => void handleRemoveAttachment()}
        title={t('detail.removeAttachmentTitle')}
        description={t('detail.removeAttachmentDescription')}
        confirmButtonText={t('detail.removeAttachmentConfirm')}
        cancelButtonText={t('detail.keepAttachment')}
        isLoading={removeAttachmentMutation.isPending}
        className="max-w-130!"
      />

      <AssignSupportTicketModal
        isOpen={assignModalOpen}
        ticketId={ticket.id}
        currentAssignee={ticket.assignedTo}
        existingGithubIssueNumber={ticket.githubIssueNumber}
        existingGithubIssueUrl={ticket.githubIssueUrl}
        assigneeOptions={assigneeOptions}
        currentUserId={user?.id}
        isLoadingUsers={isLoadingAssignees}
        onClose={() => setAssignModalOpen(false)}
      />

      {concludeTargetStatus ? (
        <CloseResolveTicketModal
          isOpen
          ticketId={ticket.id}
          targetStatus={concludeTargetStatus}
          initialConclusion={ticket.conclusion}
          onClose={() => setConcludeTargetStatus(null)}
        />
      ) : null}
      </SupportTicketSectionBoundary>
    </div>
  );
};

export default SupportTicketDetailView;
