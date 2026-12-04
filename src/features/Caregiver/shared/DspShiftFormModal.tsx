import { useState } from 'react';

import NewShift from '@features/Caregiver/NewShift';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

import {
  getShiftModalCopy,
  type DspShiftModalIntent
} from './dspShiftModalUtils';

type DspShiftFormModalProps = {
  isOpen: boolean;
  intent: DspShiftModalIntent;
  shiftId?: string | null;
  clientId?: string;
  initialAddress?: string;
  initialLatitude?: number;
  initialLongitude?: number;
  initialGpsAccuracy?: number;
  onClose: () => void;
  onSaved: (result: { id?: string; status?: string }) => void;
};

export default function DspShiftFormModal({
  isOpen,
  intent,
  shiftId,
  clientId,
  initialAddress,
  initialLatitude,
  initialLongitude,
  initialGpsAccuracy,
  onClose,
  onSaved
}: DspShiftFormModalProps) {
  const { t } = useTranslation('dsp');
  const copy = getShiftModalCopy(intent, t);
  const [isSubmitting, setIsSubmitting] = useState(false);

  return (
    <Modal
      isOpen={isOpen}
      onClose={isSubmitting ? () => undefined : onClose}
      title={
        <div className="flex items-center justify-between">
          <div className="inline-block">
            <p className="text-[18px] font-semibold text-grey500">
              {copy.title}
            </p>
            <p className="text-[12px] font-normal text-grey500">
              {copy.subtitle}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close shift modal"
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
        key={shiftId ?? `create-${clientId ?? 'new'}`}
        presentation="modal"
        hideHeader
        visitId={shiftId ?? undefined}
        isOngoingContext={intent === 'ongoing' || intent === 'create'}
        initialClientId={intent === 'create' ? clientId : undefined}
        initialAddress={intent === 'create' ? initialAddress : undefined}
        initialLatitude={intent === 'create' ? initialLatitude : undefined}
        initialLongitude={intent === 'create' ? initialLongitude : undefined}
        initialGpsAccuracy={
          intent === 'create' ? initialGpsAccuracy : undefined
        }
        onClose={onClose}
        onSaved={onSaved}
        onSubmittingChange={setIsSubmitting}
      />
    </Modal>
  );
}
