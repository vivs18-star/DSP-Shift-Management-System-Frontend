import { useMemo, useState } from 'react';

import { useAiAssistAssignees, useAssignAiSuggestion } from '@api/aiAssist';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import { showCustomToast } from '@lib/Common/Toast';
import { useTranslation } from 'react-i18next';

interface AssignSuggestionModalProps {
  isOpen: boolean;
  onClose: () => void;
  suggestionId: string;
}

export const AssignSuggestionModal = ({
  isOpen,
  onClose,
  suggestionId
}: AssignSuggestionModalProps) => {
  const { t } = useTranslation(['aiAssist', 'common']);
  const [selectedAssignee, setSelectedAssignee] =
    useState<OptionTypeGlobal | null>(null);
  const { data: assignees = [], isLoading } = useAiAssistAssignees();
  const assignMutation = useAssignAiSuggestion();

  const assigneeOptions = useMemo(
    () =>
      assignees.map((user) => ({
        label: `${user.firstName} ${user.lastName} — ${user.role}`,
        value: user.id
      })),
    [assignees]
  );

  const handleClose = () => {
    setSelectedAssignee(null);
    onClose();
  };

  const handleAssign = async () => {
    const assigneeUserId = selectedAssignee?.value as string | undefined;
    if (!assigneeUserId) return;

    try {
      await assignMutation.mutateAsync({
        id: suggestionId,
        assigneeUserId
      });
      showCustomToast(t('assignModal.toastSuccess'), 'SUCCESS');
      setSelectedAssignee(null);
      onClose();
    } catch {
      showCustomToast(t('assignModal.toastError'), 'ERROR');
    }
  };

  const footer = (
    <div className="flex w-full justify-between items-center gap-3">
      <Button
        variant="outline"
        onClick={handleClose}
        isDisabled={assignMutation.isPending}
      >
        {t('common:buttons.cancel')}
      </Button>
      <Button
        variant="filled"
        onClick={handleAssign}
        isLoading={assignMutation.isPending}
        isDisabled={!selectedAssignee?.value || assignMutation.isPending}
      >
        {t('assignModal.assign')}
      </Button>
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={t('assignModal.title')}
      width="sm"
      footer={footer}
    >
      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">
          {t('assignModal.selectReviewer')}
        </label>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">
            {t('assignModal.loadingUsers')}
          </p>
        ) : (
          <Select
            name="assignee"
            value={selectedAssignee}
            onChange={(val) => setSelectedAssignee(val as OptionTypeGlobal)}
            options={assigneeOptions}
            placeholder={t('assignModal.chooseUser')}
            portalRootId
          />
        )}
      </div>
    </Modal>
  );
};
