import React from 'react';

import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

type LowMileageAcknowledgmentModalProps = {
  isOpen: boolean;
  remainingMiles: number;
  onAccept: () => void;
  onClose: () => void;
};

const LowMileageAcknowledgmentModal: React.FC<
  LowMileageAcknowledgmentModalProps
> = ({ isOpen, remainingMiles, onAccept, onClose }) => {
  const { t } = useTranslation('dsp');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      hideCloseButton
      width="sm"
      parentClassName="z-[110]"
      className="!rounded-2xl"
      modalBodyRGClassName="!p-6 sm:!p-8"
      footerClassName="!px-6 sm:!px-8"
      footerInnerClassName="!py-4 sm:!py-5 gap-3 w-full !justify-stretch"
      footer={
        <Button
          variant="filled"
          title={t('newShift.lowMileage.accept')}
          onClick={onAccept}
          className="w-full rounded-10px font-semibold!"
          parentClassName="min-w-0 flex-1"
        />
      }
    >
      <div className="flex flex-col items-center text-center gap-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 dark:bg-amber-900/40">
          <Icon
            name="alerttriangle"
            className="icon-wrapper h-7 w-7 text-amber-500"
          />
        </div>
        <div className="flex max-w-xl flex-col gap-2">
          <h3 className="text-xl font-semibold text-foreground sm:text-2xl">
            {t('newShift.lowMileage.title')}
          </h3>
          <p className="text-15px leading-relaxed text-muted-foreground sm:text-base">
            {t('newShift.lowMileage.message', {
              miles: remainingMiles.toFixed(1)
            })}
          </p>
        </div>
      </div>
    </Modal>
  );
};

export default LowMileageAcknowledgmentModal;
