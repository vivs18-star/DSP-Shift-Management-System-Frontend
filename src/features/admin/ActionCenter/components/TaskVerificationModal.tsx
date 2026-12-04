import React, { useState } from 'react';

import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

import { ActionItem } from '../api/types';

interface TaskVerificationModalProps {
  item: ActionItem | null;
  onClose: () => void;
  onVerify: (
    decision: 'APPROVED' | 'REJECTED',
    rejectionReason?: string,
    notes?: string
  ) => void;
  isVerifying: boolean;
}

const TaskVerificationModal: React.FC<TaskVerificationModalProps> = ({
  item,
  onClose,
  onVerify,
  isVerifying
}) => {
  const { t } = useTranslation(['actionCenter', 'common']);
  const [decision, setDecision] = useState<'APPROVED' | 'REJECTED'>('APPROVED');
  const [notes, setNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');

  if (!item) return null;

  const handleSubmit = () => {
    onVerify(
      decision,
      decision === 'REJECTED' ? rejectionReason : undefined,
      notes
    );
  };

  const footer = (
    <div className="flex w-full justify-end gap-3">
      <Button variant="outline" onClick={onClose} isDisabled={isVerifying}>
        {t('common:buttons.cancel')}
      </Button>
      <Button
        variant="filled"
        className={
          decision === 'APPROVED'
            ? 'bg-green-600 hover:bg-green-700 text-white!'
            : 'bg-red-600 hover:bg-red-700 text-white!'
        }
        onClick={handleSubmit}
        isLoading={isVerifying}
        isDisabled={
          isVerifying || (decision === 'REJECTED' && !rejectionReason.trim())
        }
      >
        {decision === 'APPROVED'
          ? t('modals.approveTask')
          : t('modals.rejectTask')}
      </Button>
    </div>
  );

  return (
    <Modal
      isOpen={!!item}
      onClose={onClose}
      title={t('modals.verifyTaskTitle')}
      width="md"
      footer={footer}
    >
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          {t('modals.verifyTaskDescription')}{' '}
          <span className="font-medium text-foreground">{item.title}</span>
        </p>

        <div className="flex gap-4">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="decision"
              value="APPROVED"
              checked={decision === 'APPROVED'}
              onChange={() => setDecision('APPROVED')}
              className="text-green-600 focus:ring-green-500"
            />
            <span className="text-sm font-medium">{t('modals.approve')}</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="decision"
              value="REJECTED"
              checked={decision === 'REJECTED'}
              onChange={() => setDecision('REJECTED')}
              className="text-red-600 focus:ring-red-500"
            />
            <span className="text-sm font-medium">{t('modals.reject')}</span>
          </label>
        </div>

        {decision === 'REJECTED' && (
          <div>
            <label className="block text-sm font-medium mb-1">
              {t('modals.rejectionReasonLabel')}{' '}
              <span className="text-red-500">*</span>
            </label>
            <textarea
              placeholder={t('modals.rejectionReasonPlaceholder')}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              className="inputRG w-full"
              rows={3}
            />
          </div>
        )}

        <div>
          <label className="block text-sm font-medium mb-1">
            {t('modals.additionalNotesLabel')}
          </label>
          <textarea
            placeholder={t('modals.additionalNotesPlaceholder')}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="inputRG w-full"
            rows={2}
          />
        </div>
      </div>
    </Modal>
  );
};

export default TaskVerificationModal;
