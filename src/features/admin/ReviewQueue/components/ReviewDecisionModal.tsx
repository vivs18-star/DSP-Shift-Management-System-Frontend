import { useEffect, useMemo } from 'react';

import {
  useApproveReviewQueueItem,
  useAssignReviewQueueItem,
  useRejectReviewQueueItem,
  useReviewQueueAssignees
} from '@api/reviewQueue';
import { yupResolver } from '@hookform/resolvers/yup';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import TextArea from '@lib/Common/Textarea';
import { showCustomToast } from '@lib/Common/Toast';
import {
  REVIEW_DECISION_NOTES_MAX_LENGTH,
  reviewDecisionSchema,
  type ReviewDecisionAction,
  type ReviewDecisionSchemaType
} from '@schema/reviewQueueSchema';
import { type Resolver, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { reviewerName } from '../utils';

interface ReviewDecisionModalProps {
  itemId: string;
  action: ReviewDecisionAction | null;
  onClose: () => void;
  onDone?: () => void;
}

const TITLE_KEY: Record<ReviewDecisionAction, string> = {
  approve: 'decision.approveTitle',
  reject: 'decision.rejectTitle',
  assign: 'decision.assignTitle'
};

const SUCCESS_KEY: Record<ReviewDecisionAction, string> = {
  approve: 'decision.approved',
  reject: 'decision.rejected',
  assign: 'decision.assigned'
};

export const ReviewDecisionModal = ({
  itemId,
  action,
  onClose,
  onDone
}: ReviewDecisionModalProps) => {
  const { t } = useTranslation('reviewQueue');
  const isAssign = action === 'assign';

  const approveMutation = useApproveReviewQueueItem();
  const rejectMutation = useRejectReviewQueueItem();
  const assignMutation = useAssignReviewQueueItem();
  const {
    data: assignees = [],
    isLoading: isAssigneesLoading,
    isError: isAssigneesError
  } = useReviewQueueAssignees(isAssign);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors }
  } = useForm<ReviewDecisionSchemaType>({
    resolver: yupResolver(
      reviewDecisionSchema
    ) as Resolver<ReviewDecisionSchemaType>,
    defaultValues: {
      action: action ?? 'approve',
      decisionNotes: '',
      assigneeUserId: ''
    }
  });

  useEffect(() => {
    if (action) {
      reset({ action, decisionNotes: '', assigneeUserId: '' });
    }
  }, [action, reset]);

  const assigneeOptions = useMemo<OptionTypeGlobal[]>(
    () =>
      assignees.map((user) => ({
        label: [reviewerName(user) ?? user.id, user.role]
          .filter(Boolean)
          .join(' — '),
        value: user.id
      })),
    [assignees]
  );

  const selectedAssigneeId = watch('assigneeUserId');
  const selectedAssignee =
    assigneeOptions.find((option) => option.value === selectedAssigneeId) ??
    null;

  const isSubmitting =
    approveMutation.isPending ||
    rejectMutation.isPending ||
    assignMutation.isPending;

  const onSubmit = async (values: ReviewDecisionSchemaType) => {
    if (!action) return;
    const decisionNotes = values.decisionNotes.trim() || undefined;

    try {
      if (action === 'approve') {
        await approveMutation.mutateAsync({ id: itemId, decisionNotes });
      } else if (action === 'reject') {
        await rejectMutation.mutateAsync({ id: itemId, decisionNotes });
      } else {
        await assignMutation.mutateAsync({
          id: itemId,
          assigneeUserId: values.assigneeUserId,
          decisionNotes
        });
      }
      showCustomToast(t(SUCCESS_KEY[action]), 'SUCCESS');
      onDone?.();
      onClose();
    } catch {
      showCustomToast(t('decision.failed'), 'ERROR');
    }
  };

  if (!action) return null;

  const footer = (
    <div className="flex w-full items-center justify-between gap-3">
      <Button
        variant="outline"
        onClick={onClose}
        isDisabled={isSubmitting}
        title={t('decision.cancel')}
      />
      <Button
        variant={action === 'reject' ? 'danger' : 'filled'}
        onClick={handleSubmit(onSubmit)}
        isLoading={isSubmitting}
        title={t('decision.submit')}
      />
    </div>
  );

  return (
    <Modal
      isOpen={Boolean(action)}
      onClose={onClose}
      title={t(TITLE_KEY[action])}
      width="sm"
      footer={footer}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit(onSubmit)();
        }}
      >
        {isAssign && (
          <div className="flex flex-col gap-2">
            {isAssigneesLoading ? (
              <p className="text-sm text-muted-foreground">
                {t('decision.loadingAssignees')}
              </p>
            ) : isAssigneesError ? (
              <p className="text-sm text-red-500">
                {t('decision.assigneesError')}
              </p>
            ) : (
              <Select
                label={t('decision.assigneeLabel')}
                isRequired
                value={selectedAssignee}
                onChange={(value) =>
                  setValue(
                    'assigneeUserId',
                    (value as OptionTypeGlobal | null)?.value ?? '',
                    { shouldValidate: true }
                  )
                }
                options={assigneeOptions}
                placeholder={t('decision.assigneePlaceholder')}
                error={errors.assigneeUserId?.message}
                portalRootId
              />
            )}
          </div>
        )}

        <TextArea<ReviewDecisionSchemaType>
          name="decisionNotes"
          register={register}
          label={t('decision.notesLabel')}
          isRequired={action === 'reject'}
          placeholder={t('decision.notesPlaceholder')}
          rows={4}
          error={errors.decisionNotes?.message}
        />
        {action === 'reject' && !errors.decisionNotes && (
          <p className="-mt-2 text-xs text-muted-foreground">
            {t('decision.notesRequiredHint')}
          </p>
        )}
        <p className="-mt-2 text-right text-xs text-muted-foreground">
          {(watch('decisionNotes') ?? '').length}/
          {REVIEW_DECISION_NOTES_MAX_LENGTH}
        </p>
      </form>
    </Modal>
  );
};

export default ReviewDecisionModal;
