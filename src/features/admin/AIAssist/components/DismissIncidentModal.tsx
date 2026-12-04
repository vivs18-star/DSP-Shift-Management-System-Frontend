import { useState } from 'react';

import Button from '@lib/Common/Button';
import { Icon } from '@lib/Common/Icon';
import { useTranslation } from 'react-i18next';

interface DismissIncidentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => void;
  isSubmitting?: boolean;
}

export const DismissIncidentModal = ({
  isOpen,
  onClose,
  onSubmit,
  isSubmitting
}: DismissIncidentModalProps) => {
  const { t } = useTranslation(['aiAssist', 'common']);
  const [reason, setReason] = useState('');

  if (!isOpen) return null;

  const handleSubmit = () => {
    const trimmed = reason.trim();
    if (!trimmed) return;
    onSubmit(trimmed);
  };

  const handleClose = () => {
    setReason('');
    onClose();
  };

  return (
    <>
      <div className="fixed inset-0 z-[60] bg-black/40" onClick={handleClose} />
      <div className="fixed inset-0 z-[60] flex items-center justify-center pointer-events-none">
        <div className="pointer-events-auto w-full max-w-lg rounded-lg border border-border bg-card shadow-xl">
          <div className="flex items-center justify-between border-b border-border p-4">
            <h3 className="text-lg font-medium text-foreground">
              {t('dismissModal.title')}
            </h3>
            <Button
              variant="none"
              onClick={handleClose}
              className="rounded p-1! hover:bg-muted"
              icon={
                <Icon name="close" className="h-5 w-5 text-muted-foreground" />
              }
            />
          </div>

          <div className="p-4">
            <p className="mb-3 text-sm text-muted-foreground">
              {t('dismissModal.description')}
            </p>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={4}
              placeholder={t('dismissModal.reasonPlaceholder')}
              className="w-full resize-y rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
            />
          </div>

          <div className="flex justify-end gap-3 border-t border-border p-4">
            <Button
              variant="none"
              onClick={handleClose}
              className="rounded-md border border-border px-4! py-2! text-sm! text-foreground hover:bg-muted"
              title={t('common:buttons.cancel')}
            />
            <Button
              variant="none"
              onClick={handleSubmit}
              isDisabled={!reason.trim() || isSubmitting}
              className="rounded-md bg-red-600 px-4! py-2! text-sm! text-white hover:bg-red-700 disabled:opacity-50"
              title={
                isSubmitting
                  ? t('dismissModal.dismissing')
                  : t('dismissModal.dismissIncident')
              }
            />
          </div>
        </div>
      </div>
    </>
  );
};

export default DismissIncidentModal;
