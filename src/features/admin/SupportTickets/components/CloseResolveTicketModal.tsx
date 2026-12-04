import { useEffect, useState } from 'react';

import { useUpdateSupportTicket } from '@api/supportTickets';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import { showCustomToast } from '@lib/Common/Toast';
import { useTranslation } from 'react-i18next';

import {
  SUPPORT_TICKET_CONCLUSION_I18N_KEYS,
  SUPPORT_TICKET_CONCLUSION_MAX_LENGTH,
  type SupportTicketConcludingStatus
} from '../utils/display';
import { supportTicketOutlineButtonClass } from '../utils/ui';

type CloseResolveTicketModalProps = {
  isOpen: boolean;
  ticketId: string;
  targetStatus: SupportTicketConcludingStatus;
  initialConclusion?: string | null;
  onClose: () => void;
  onCompleted?: () => void;
};

export const CloseResolveTicketModal = ({
  isOpen,
  ticketId,
  targetStatus,
  initialConclusion,
  onClose,
  onCompleted
}: CloseResolveTicketModalProps) => {
  const { t } = useTranslation(['supportTickets', 'common']);
  const updateMutation = useUpdateSupportTicket();
  const [conclusion, setConclusion] = useState('');
  const copyKeys = SUPPORT_TICKET_CONCLUSION_I18N_KEYS[targetStatus];

  useEffect(() => {
    if (!isOpen) return;
    setConclusion(initialConclusion?.trim() ?? '');
  }, [isOpen, initialConclusion]);

  const handleClose = () => {
    if (updateMutation.isPending) return;
    onClose();
  };

  const handleSubmit = async () => {
    const trimmed = conclusion.trim();
    if (!trimmed) {
      showCustomToast(t('detail.conclusionRequired'), 'ERROR');
      return;
    }

    try {
      await updateMutation.mutateAsync({
        id: ticketId,
        payload: {
          status: targetStatus,
          conclusion: trimmed
        }
      });
      showCustomToast(t(copyKeys.success), 'SUCCESS');
      onCompleted?.();
      onClose();
    } catch {
      showCustomToast(t('detail.updateError'), 'ERROR');
    }
  };

  const title = t(copyKeys.title);
  const confirmLabel = t(copyKeys.confirm);

  const footer = (
    <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
      <Button
        variant="outline"
        title={t('common:buttons.cancel')}
        onClick={handleClose}
        isDisabled={updateMutation.isPending}
        className={supportTicketOutlineButtonClass}
      />
      <Button
        variant="filled"
        title={confirmLabel}
        onClick={() => void handleSubmit()}
        isLoading={updateMutation.isPending}
        isDisabled={updateMutation.isPending || !conclusion.trim()}
        className="cursor-pointer rounded-xl"
      />
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={title}
      width="sm"
      footer={footer}
      modalBodyRGClassName="!p-5 md:!p-6"
    >
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          {t('detail.conclusionHelp')}
        </p>
        <div>
          <label
            htmlFor="support-ticket-conclusion"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            {t('detail.conclusion')}
          </label>
          <textarea
            id="support-ticket-conclusion"
            value={conclusion}
            onChange={(event) =>
              setConclusion(
                event.target.value.slice(
                  0,
                  SUPPORT_TICKET_CONCLUSION_MAX_LENGTH
                )
              )
            }
            rows={5}
            maxLength={SUPPORT_TICKET_CONCLUSION_MAX_LENGTH}
            placeholder={t('detail.conclusionPlaceholder')}
            className="w-full resize-y rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground outline-none ring-dsp-cta/30 transition-shadow placeholder:text-muted-foreground focus:ring-2 dark:ring-dsp-link/30"
          />
          <p className="mt-1.5 text-xs text-muted-foreground">
            {t('detail.conclusionHint', {
              count: conclusion.trim().length,
              max: SUPPORT_TICKET_CONCLUSION_MAX_LENGTH
            })}
          </p>
        </div>
      </div>
    </Modal>
  );
};
