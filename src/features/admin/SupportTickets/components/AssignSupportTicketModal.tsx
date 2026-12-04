import { useEffect, useMemo, useState } from 'react';

import { useAssignSupportTicket } from '@api/supportTickets';
import Button from '@lib/Common/Button';
import { Icon } from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import Select from '@lib/Common/Select';
import { showCustomToast } from '@lib/Common/Toast';
import { useTranslation } from 'react-i18next';

import {
  filterAssigneeOption,
  getAssigneeRoleChipClass,
  getAssigneeRoleLabel,
  type SupportTicketAssigneeOption
} from '../utils/assignee';
import {
  supportTicketOutlineButtonClass,
  supportTicketSectionLabel
} from '../utils/ui';

import {
  AssigneeOptionLabel,
  AssigneeSelectOption
} from './AssigneeOptionLabel';
import { SupportTicketAvatar } from './SupportTicketUserChip';

type AssignSupportTicketModalProps = {
  isOpen: boolean;
  ticketId: string;
  currentAssignee?: { id: string; name: string | null } | null;
  /** Existing linked GitHub issue — reused on Technical Support reassign. */
  existingGithubIssueNumber?: number | null;
  existingGithubIssueUrl?: string | null;
  assigneeOptions: SupportTicketAssigneeOption[];
  currentUserId?: string;
  isLoadingUsers?: boolean;
  onClose: () => void;
  onAssigned?: () => void;
};

export const AssignSupportTicketModal = ({
  isOpen,
  ticketId,
  currentAssignee,
  existingGithubIssueNumber,
  existingGithubIssueUrl,
  assigneeOptions,
  currentUserId,
  isLoadingUsers = false,
  onClose,
  onAssigned
}: AssignSupportTicketModalProps) => {
  const { t } = useTranslation(['supportTickets', 'common']);
  const assignMutation = useAssignSupportTicket();
  const [selectedAssignee, setSelectedAssignee] =
    useState<SupportTicketAssigneeOption | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedAssignee(
      currentAssignee?.id
        ? (assigneeOptions.find(
            (option) => option.value === currentAssignee.id
          ) ?? {
            label: currentAssignee.name ?? t('detail.unknownUser'),
            value: currentAssignee.id
          })
        : null
    );
  }, [isOpen, currentAssignee, assigneeOptions, t]);

  const selectedAssigneeId = selectedAssignee?.value as string | undefined;
  const currentAssigneeId = currentAssignee?.id;
  const hasAssignmentChange = selectedAssigneeId !== currentAssigneeId;

  const currentAssigneeLabel = useMemo(() => {
    if (!currentAssignee?.name) return t('queue.unassigned');
    return currentAssignee.name;
  }, [currentAssignee?.name, t]);

  const currentAssigneeOption = useMemo(() => {
    if (!currentAssignee?.id) return null;
    return (
      assigneeOptions.find((option) => option.value === currentAssignee.id) ??
      null
    );
  }, [assigneeOptions, currentAssignee?.id]);

  const selfOption = useMemo(
    () =>
      currentUserId
        ? (assigneeOptions.find((option) => option.value === currentUserId) ??
          null)
        : null,
    [assigneeOptions, currentUserId]
  );

  const currentAssigneeRoleLabel = getAssigneeRoleLabel(
    currentAssigneeOption?.roleName,
    currentAssigneeOption?.roleSlug
  );

  const handleClose = () => {
    onClose();
  };

  const handleAssign = async () => {
    try {
      const isGroup =
        selectedAssignee?.kind === 'group' ||
        selectedAssignee?.roleSlug === 'GROUP';
      const result = await assignMutation.mutateAsync({
        id: ticketId,
        payload: isGroup
          ? {
              assignedToUserId: null,
              assignedToGroupId: selectedAssigneeId ?? null
            }
          : {
              assignedToUserId: selectedAssigneeId ?? null,
              assignedToGroupId: null
            }
      });
      const updated = result.data;
      const hadGithubBefore = Boolean(
        existingGithubIssueNumber || existingGithubIssueUrl
      );
      if (isGroup && updated?.githubIssueUrl) {
        const numberLabel = updated.githubIssueNumber
          ? `#${updated.githubIssueNumber}`
          : t('detail.githubIssue');
        showCustomToast(
          t(
            hadGithubBefore
              ? 'detail.assignSuccessGithubReused'
              : 'detail.assignSuccessWithGithub',
            { number: numberLabel }
          ),
          'SUCCESS'
        );
      } else {
        showCustomToast(t('detail.assignSuccess'), 'SUCCESS');
      }
      onAssigned?.();
      onClose();
    } catch {
      showCustomToast(t('detail.assignError'), 'ERROR');
    }
  };

  const footer = (
    <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
      <Button
        variant="outline"
        title={t('common:buttons.cancel')}
        onClick={handleClose}
        isDisabled={assignMutation.isPending}
        className={supportTicketOutlineButtonClass}
      />
      <Button
        variant="filled"
        title={t('detail.assignConfirm')}
        onClick={() => void handleAssign()}
        icon={
          <Icon name="adduser" className="icon-wrapper h-4 w-4 text-white" />
        }
        isIconFirst
        isLoading={assignMutation.isPending}
        isDisabled={
          assignMutation.isPending || isLoadingUsers || !hasAssignmentChange
        }
        className="cursor-pointer rounded-xl"
      />
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={t('detail.assignTitle')}
      width="sm"
      footer={footer}
      modalBodyRGClassName="!p-5 md:!p-6"
    >
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          {t('detail.assignHelp')}
        </p>

        <div className="rounded-xl border border-border bg-muted/40 px-3.5 py-3 dark:border-border/70 dark:bg-muted/25">
          <p className={supportTicketSectionLabel}>
            {t('detail.currentAssignee')}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {currentAssignee?.name ? (
              <SupportTicketAvatar name={currentAssignee.name} />
            ) : null}
            <span className="text-sm font-medium text-foreground">
              {currentAssigneeLabel}
            </span>
            {currentAssigneeRoleLabel ? (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ${getAssigneeRoleChipClass(currentAssigneeOption?.roleSlug)}`}
              >
                {currentAssigneeRoleLabel}
              </span>
            ) : null}
          </div>
        </div>

        {selfOption ? (
          <button
            type="button"
            onClick={() => setSelectedAssignee(selfOption)}
            disabled={selectedAssigneeId === selfOption.value || isLoadingUsers}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg text-sm font-medium text-dsp-cta transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50 dark:text-dsp-link"
          >
            <Icon
              name="adduser"
              className="icon-wrapper h-3.5 w-3.5 text-current"
            />
            {t('detail.assignToMe')}
          </button>
        ) : null}

        <Select
          label={t('detail.assignee')}
          name="assignee"
          value={selectedAssignee}
          onChange={(option) =>
            setSelectedAssignee(option as SupportTicketAssigneeOption | null)
          }
          options={assigneeOptions}
          placeholder={t('detail.assignPlaceholder')}
          formatOptionLabel={(option) => (
            <AssigneeOptionLabel
              option={option as SupportTicketAssigneeOption}
            />
          )}
          filterOption={filterAssigneeOption}
          components={{ Option: AssigneeSelectOption }}
          isClearable
          isSearchable
          isLoading={isLoadingUsers}
          isDisabled={isLoadingUsers}
          portalRootId
        />
      </div>
    </Modal>
  );
};
