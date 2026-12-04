import React from 'react';

import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import { SHIFT_SUMMARY_MIN_LENGTH } from '@schema/shiftSummaryValidation';
import { useTranslation } from 'react-i18next';

type ShortNotesAiPromptModalProps = {
  isOpen: boolean;
  isGenerating?: boolean;
  onYes: () => void;
  onClose: () => void;
};

const ShortNotesAiPromptModal: React.FC<ShortNotesAiPromptModalProps> = ({
  isOpen,
  isGenerating = false,
  onYes,
  onClose
}) => {
  const { t } = useTranslation('dsp');

  return (
    <Modal
      isOpen={isOpen}
      onClose={isGenerating ? () => undefined : onClose}
      hideCloseButton
      width="sm"
      parentClassName="z-[110]"
      className="!rounded-2xl"
      modalBodyRGClassName="!p-6 sm:!p-8"
      footerClassName="!px-6 sm:!px-8"
      footerInnerClassName="!py-4 sm:!py-5 gap-3 w-full !justify-stretch"
      footer={
        <>
          <Button
            variant="outline"
            title={t('newShift.shortNotesAi.close')}
            onClick={() => {
              if (isGenerating) return;
              onClose();
            }}
            isDisabled={isGenerating}
            className="w-full rounded-10px font-semibold!"
            parentClassName="min-w-0 flex-1"
          />
          <Button
            variant="filled"
            title={
              isGenerating
                ? t('newShift.shortNotesAi.generating')
                : t('newShift.shortNotesAi.yes')
            }
            onClick={onYes}
            isLoading={isGenerating}
            isDisabled={isGenerating}
            className="w-full rounded-10px font-semibold!"
            parentClassName="min-w-0 flex-1"
          />
        </>
      }
    >
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 dark:bg-amber-900/40">
          <Icon
            name="alerttriangle"
            className="icon-wrapper h-7 w-7 text-amber-500"
          />
        </div>
        <div className="flex max-w-xl flex-col gap-3">
          <h3 className="text-xl font-semibold text-foreground sm:text-2xl">
            {t('newShift.shortNotesAi.title')}
          </h3>
          <p className="text-15px leading-relaxed text-muted-foreground sm:text-base">
            {t('newShift.shortNotesAi.description', {
              min: SHIFT_SUMMARY_MIN_LENGTH
            })}
          </p>
        </div>
      </div>
    </Modal>
  );
};

export default ShortNotesAiPromptModal;
