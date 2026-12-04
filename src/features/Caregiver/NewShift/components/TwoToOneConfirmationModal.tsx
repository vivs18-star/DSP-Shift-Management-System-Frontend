import { useRespondToConfirmation } from '@api/careSession';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

import type { TwoToOneConfirmationDTO } from '@api/types/careSession.dto';

type TwoToOneConfirmationModalProps = {
  isOpen: boolean;
  confirmation: TwoToOneConfirmationDTO | null;
  onClose: () => void;
};

const TwoToOneConfirmationModal = ({
  isOpen,
  confirmation,
  onClose
}: TwoToOneConfirmationModalProps) => {
  const { t } = useTranslation('dsp');
  const { mutate: respond, isPending } = useRespondToConfirmation();

  if (!confirmation) return null;

  const isExisting = confirmation.role === 'EXISTING_DSP';
  const isThreeToOne = confirmation.staffingRatio === 'THREE_TO_ONE';
  const title = isThreeToOne
    ? t('newShift.threeToOne.confirmTitle', {
        defaultValue: '3 to 1 Care Confirmation'
      })
    : t(
        isExisting
          ? 'newShift.twoToOne.existingTitle'
          : 'newShift.twoToOne.confirmTitle'
      );
  const message = isThreeToOne
    ? t('newShift.threeToOne.confirmMessage', {
        defaultValue:
          'Please confirm that three DSPs are providing care for this client at the same time.'
      })
    : isExisting
      ? t('newShift.twoToOne.existingMessage')
      : t('newShift.twoToOne.confirmMessage');

  const handleRespond = (response: 'CONFIRMED' | 'DENIED') => {
    respond(
      { confirmationId: confirmation.id, payload: { response } },
      { onSuccess: () => onClose() }
    );
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title}>
      <div className="flex flex-col gap-4 p-4">
        <p className="text-sm text-foreground">{message}</p>
        <div className="flex gap-3 justify-end">
          <Button
            variant="outline"
            onClick={() => handleRespond('DENIED')}
            isDisabled={isPending}
            title={t('newShift.twoToOne.no')}
          />
          <Button
            variant="filled"
            onClick={() => handleRespond('CONFIRMED')}
            isDisabled={isPending}
            title={t('newShift.twoToOne.yesConfirm')}
          />
        </div>
      </div>
    </Modal>
  );
};

export default TwoToOneConfirmationModal;
