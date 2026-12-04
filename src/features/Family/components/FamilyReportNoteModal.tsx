import { useState } from 'react';

import { useSubmitFamilyReportNote } from '@api/familyPortal';
import { ROUTES } from '@constant/routesPath';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

type FamilyReportNoteModalProps = {
  isOpen: boolean;
  onClose: () => void;
  visitId?: string;
};

export default function FamilyReportNoteModal({
  isOpen,
  onClose,
  visitId
}: FamilyReportNoteModalProps) {
  const { t } = useTranslation('layout');
  const navigate = useNavigate();
  const [message, setMessage] = useState('');
  const { mutateAsync, isPending } = useSubmitFamilyReportNote();

  const handleClose = () => {
    if (isPending) return;
    setMessage('');
    onClose();
  };

  const handleSubmit = async () => {
    const trimmed = message.trim();
    if (!trimmed) return;
    await mutateAsync({ message: trimmed, visitId });
    setMessage('');
    onClose();
    navigate(ROUTES.FAMILY_REPORT_SUCCESS.path);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={t('family.reportIssue')}
      width="sm"
      footer={
        <div className="flex w-full gap-3">
          <Button
            variant="outline"
            title={t('cancel')}
            onClick={handleClose}
            parentClassName="flex-1"
            className="w-full"
            isDisabled={isPending}
          />
          <Button
            variant="filled"
            title={t('common:buttons.submit')}
            onClick={() => void handleSubmit()}
            parentClassName="flex-1"
            className="w-full"
            isLoading={isPending}
            isDisabled={isPending || !message.trim()}
          />
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">
          {t('family.reportModalBody')}
        </p>
        <textarea
          className="min-h-[140px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
          placeholder={t('family.reportPlaceholder')}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={5000}
        />
      </div>
    </Modal>
  );
}
