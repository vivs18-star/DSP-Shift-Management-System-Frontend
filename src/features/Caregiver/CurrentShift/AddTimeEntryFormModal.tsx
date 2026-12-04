import { useState } from 'react';

import NewShift from '@features/Caregiver/NewShift';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

type AddTimeEntryFormModalProps = {
  isOpen: boolean;
  visitId: string;
  clientId: string;
  address: string;
  onClose: () => void;
  onSubmitted: () => void;
};

export default function AddTimeEntryFormModal({
  isOpen,
  visitId,
  clientId,
  address,
  onClose,
  onSubmitted
}: AddTimeEntryFormModalProps) {
  const { t } = useTranslation('dsp');
  const [isSubmitting, setIsSubmitting] = useState(false);

  return (
    <Modal
      isOpen={isOpen}
      onClose={isSubmitting ? () => undefined : onClose}
      title={
        <div className="flex items-center justify-between">
          <div className="inline-block">
            <p className="text-[18px] font-semibold text-grey500">
              {t('timeEntry.formTitle', { defaultValue: 'Add Time Entry' })}
            </p>
            <p className="text-[12px] font-normal text-grey500">
              {t('timeEntry.formSubtitle', {
                defaultValue:
                  'Log shift details, checklist items, and notes for a completed visit.'
              })}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close time entry modal"
            onClick={onClose}
            className="group inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-mediumDarkBorder hover:border-grey500 hover:bg-grey500"
          >
            <Icon
              name="bookmark"
              strokeWidth="1"
              className="icon-wrapper size-4 stroke-grey500 group-hover:stroke-white"
            />
          </button>
        </div>
      }
      className="!rounded-[16px]"
      parentTitleClassName="!py-3"
      width="2xl"
      contentClassName="flex min-h-0 flex-col overflow-hidden p-0!"
    >
      <NewShift
        key={visitId}
        presentation="modal"
        hideHeader
        visitId={visitId}
        isOngoingContext
        isTimeEntryMode
        initialClientId={clientId}
        initialAddress={address}
        onClose={onClose}
        onSaved={() => {
          onSubmitted();
          onClose();
        }}
        onSubmittingChange={setIsSubmitting}
      />
    </Modal>
  );
}
