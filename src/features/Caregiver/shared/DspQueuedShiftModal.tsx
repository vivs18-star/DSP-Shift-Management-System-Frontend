import QueuedShift from '@features/Caregiver/QueuedShift';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

import { getShiftModalCopy } from './dspShiftModalUtils';

type DspQueuedShiftModalProps = {
  isOpen: boolean;
  shiftId?: string | null;
  onClose: () => void;
  onActivated: (shiftId: string) => void;
};

export default function DspQueuedShiftModal({
  isOpen,
  shiftId,
  onClose,
  onActivated
}: DspQueuedShiftModalProps) {
  const { t } = useTranslation('dsp');
  const copy = getShiftModalCopy('queued', t);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="min-w-0">
          <p className="text-lg font-semibold leading-7 text-foreground">
            {copy.title}
          </p>
          <p className="text-sm font-normal leading-normal text-muted-foreground">
            {copy.subtitle}
          </p>
        </div>
      }
      width="2xl"
      className="border-border bg-card sm:rounded-lg dark:bg-background"
      parentTitleClassName="border-border bg-card dark:bg-background"
      contentClassName="flex min-h-0 flex-col overflow-hidden p-0!"
    >
      <QueuedShift
        key={shiftId ?? 'queued'}
        presentation="modal"
        visitId={shiftId ?? undefined}
        onClose={onClose}
        onActivated={onActivated}
      />
    </Modal>
  );
}
