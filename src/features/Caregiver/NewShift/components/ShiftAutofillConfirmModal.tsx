import React, { useMemo } from 'react';

import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

type ShiftAutofillConfirmModalProps = {
  isOpen: boolean;
  isLoading?: boolean;
  /** @deprecated Checklist items are no longer auto-filled; ignored. */
  carePlanItemCount?: number;
  onClose: () => void;
  onConfirm: () => void;
};

const ShiftAutofillConfirmModal: React.FC<ShiftAutofillConfirmModalProps> = ({
  isOpen,
  isLoading = false,
  onClose,
  onConfirm
}) => {
  const { t } = useTranslation(['dsp', 'common']);

  const autofillFieldGroups = useMemo(
    () => [
      {
        key: 'serviceType',
        title: t('newShift.autofill.serviceTypeTitle'),
        description: t('newShift.autofill.serviceTypeDescription')
      },
      {
        key: 'generalNotes',
        title: t('newShift.autofill.generalNotesTitle'),
        description: t('newShift.autofill.generalNotesDescription')
      }
    ],
    [t]
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      hideCloseButton
      width="md"
      parentClassName="z-[110]"
      contentClassName="px-6 py-6 sm:px-8 sm:py-8"
      footerClassName="px-6 sm:px-8"
      footerInnerClassName="gap-4"
      footer={
        <>
          <Button
            variant="outline"
            title={t('newShift.autofill.noThanks')}
            onClick={onClose}
            isDisabled={isLoading}
            className="w-full rounded-10px font-semibold!"
            parentClassName="w-2/4"
          />
          <Button
            variant="filled"
            title={
              isLoading
                ? t('newShift.autofill.generatingNotes')
                : t('newShift.autofill.autoFill')
            }
            onClick={onConfirm}
            isLoading={isLoading}
            className="w-full rounded-10px font-semibold!"
            parentClassName="w-2/4"
          />
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col items-center text-center gap-4">
          <div className="w-16 h-16 rounded-full flex items-center justify-center bg-blue-50 dark:bg-blue-900/40">
            <Icon name="doc" className="icon-wrapper w-7 h-7 text-blue-500" />
          </div>
          <div className="flex flex-col gap-2 max-w-xl">
            <h3 className="text-xl sm:text-2xl font-semibold text-foreground">
              {t('newShift.autofill.title')}
            </h3>
            <p className="text-15px sm:text-base text-muted-foreground leading-relaxed">
              {t('newShift.autofill.description')}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-muted/30 p-4 sm:p-5 text-left">
          <p className="text-sm font-semibold text-foreground mb-3">
            {t('newShift.autofill.fieldsIntro')}
          </p>
          <ul className="space-y-4">
            {autofillFieldGroups.map((field) => (
              <li key={field.key} className="flex gap-3">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    {field.title}
                  </p>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {field.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-sm text-muted-foreground text-center leading-relaxed">
          {t('newShift.autofill.disclaimer')}
        </p>
      </div>
    </Modal>
  );
};

export default ShiftAutofillConfirmModal;
