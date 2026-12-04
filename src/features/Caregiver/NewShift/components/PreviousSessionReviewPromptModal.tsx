import React from 'react';

import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

type PreviousSessionReviewPromptModalProps = {
  isOpen: boolean;
  onReview: () => void;
  onDismiss: () => void;
};

const PreviousSessionReviewPromptModal: React.FC<
  PreviousSessionReviewPromptModalProps
> = ({ isOpen, onReview, onDismiss }) => {
  const { t } = useTranslation(['dsp', 'common']);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onDismiss}
      hideCloseButton
      width="md"
      parentClassName="z-[110]"
      contentClassName="px-6 py-6 sm:px-8 sm:py-8"
      footerClassName="!px-6 sm:!px-8"
      footerInnerClassName="!py-4 sm:!py-5 gap-3 w-full !justify-stretch"
      footer={
        <>
          <Button
            variant="outline"
            title={t('newShift.previousSessionReview.dismiss')}
            onClick={onDismiss}
            className="w-full rounded-10px font-semibold!"
            parentClassName="min-w-0 flex-1"
          />
          <Button
            variant="filled"
            title={t('newShift.previousSessionReview.review')}
            onClick={onReview}
            className="w-full rounded-10px font-semibold!"
            parentClassName="min-w-0 flex-1"
          />
        </>
      }
    >
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-50 dark:bg-blue-900/40">
          <Icon name="doc" className="icon-wrapper h-7 w-7 text-blue-500" />
        </div>
        <div className="flex max-w-xl flex-col gap-2">
          <h3 className="text-xl font-semibold text-foreground sm:text-2xl">
            {t('newShift.previousSessionReview.promptTitle')}
          </h3>
          <p className="text-15px leading-relaxed text-muted-foreground sm:text-base">
            {t('newShift.previousSessionReview.promptDescription')}
          </p>
        </div>
      </div>
    </Modal>
  );
};

export default PreviousSessionReviewPromptModal;
