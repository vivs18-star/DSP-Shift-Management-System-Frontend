import { useEffect, useMemo } from 'react';

import { useGetPendingAcknowledgements } from '@api/announcements';
import {
  useAcknowledgeCareChange,
  useGetPendingCareChangeAcknowledgements
} from '@api/careChangeAcknowledgements';
import { USER_ROLE } from '@api/types/user.dto';
import { CAPTIVE_ACK_MODAL_Z_CLASS } from '@constant/index';
import CareChangeDiffView from '@features/Caregiver/CareChange/CareChangeDiffView';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import { useTranslation } from 'react-i18next';

import { CARE_CHANGE_ACK_REQUIRED_EVENT } from '@/helper/careChangeRejection';

/**
 * Captive DSP modal for pending client care-change acknowledgements.
 * Shown after require-ack announcements (one at a time).
 */
const CareChangeAcknowledgementProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const authUser = useAppSelector(currentUser);
  const isDsp = authUser?.role?.slug === USER_ROLE.DSP;
  const { t } = useTranslation('dsp');

  const { data: announcementPending = [] } =
    useGetPendingAcknowledgements(isDsp);
  const hasAnnouncementGate = announcementPending.length > 0;

  const {
    data: pending = [],
    refetch,
    isFetching
  } = useGetPendingCareChangeAcknowledgements(isDsp);

  const current = pending[0];
  const { mutate: acknowledge, isPending } = useAcknowledgeCareChange();

  const shouldShowModal = Boolean(current) && !hasAnnouncementGate;

  useEffect(() => {
    const handler = () => {
      void refetch();
    };
    window.addEventListener(CARE_CHANGE_ACK_REQUIRED_EVENT, handler);
    return () =>
      window.removeEventListener(CARE_CHANGE_ACK_REQUIRED_EVENT, handler);
  }, [refetch]);

  const title = useMemo(
    () =>
      t('careChange.modalTitle', {
        defaultValue: 'Client care information updated'
      }),
    [t]
  );

  const handleAcknowledge = () => {
    if (!current) return;
    acknowledge(
      { eventId: current.eventId },
      {
        onSuccess: () => {
          void refetch();
        }
      }
    );
  };

  return (
    <>
      {children}
      {current && !hasAnnouncementGate ? (
        <Modal
          isOpen={shouldShowModal}
          onClose={() => undefined}
          hideCloseButton
          width="md"
          parentClassName={CAPTIVE_ACK_MODAL_Z_CLASS}
          className="!rounded-2xl"
          modalBodyRGClassName="!p-6 sm:!p-8"
          footerClassName="!px-6 sm:!px-8"
          footerInnerClassName="!py-4 sm:!py-5 gap-3 w-full !justify-stretch"
          title={
            <div className="flex flex-col gap-1">
              <span className="text-base font-semibold text-foreground">
                {title}
              </span>
              <span className="text-sm font-normal text-muted-foreground">
                {current.clientName}
              </span>
            </div>
          }
          footer={
            <Button
              variant="filled"
              title={t('careChange.acknowledge', {
                defaultValue: 'Acknowledge'
              })}
              onClick={handleAcknowledge}
              isDisabled={isPending || isFetching}
              className="w-full rounded-10px font-semibold!"
              parentClassName="min-w-0 flex-1"
            />
          }
        >
          <CareChangeDiffView
            clientName={current.clientName}
            changeFields={current.changeFields}
            carePlanDiff={current.carePlanDiff}
          />
        </Modal>
      ) : null}
    </>
  );
};

export default CareChangeAcknowledgementProvider;
