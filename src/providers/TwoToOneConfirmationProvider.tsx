import { useEffect, useState } from 'react';

import {
  careSessionQueryKey,
  useGetMyPendingConfirmation,
  useRespondToConfirmation
} from '@api/careSession';
import { queryClient } from '@api/QueryProvider';
import { USER_ROLE } from '@api/types/user.dto';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import { useTranslation } from 'react-i18next';

import { socket } from '@/socket/index';

/**
 * Global provider that shows a 2-to-1 confirmation popup for DSPs
 * whenever they have a pending confirmation — regardless of which page they're on.
 * Live path: socket `TWO_TO_ONE_CONFIRM_REQUEST`, plus one refetch on connect
 * so a prompt created while the socket was down is not missed.
 * Backup poll runs only while the socket is disconnected.
 */
const TwoToOneConfirmationProvider: React.FC<{ children: React.ReactNode }> = ({
  children
}) => {
  const { t } = useTranslation('dsp');
  const authUser = useAppSelector(currentUser);
  const isDsp = authUser?.role?.slug === USER_ROLE.DSP;

  const { data: confirmation } = useGetMyPendingConfirmation(isDsp);

  const { mutate: respond, isPending } = useRespondToConfirmation();

  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (confirmation) {
      setIsOpen(true);
    } else {
      setIsOpen(false);
    }
  }, [confirmation]);

  useEffect(() => {
    const refetchConfirmation = () => {
      void queryClient.invalidateQueries({
        queryKey: careSessionQueryKey.myConfirmation()
      });
    };
    window.addEventListener(
      'rivergrand:visit-sync-needed',
      refetchConfirmation
    );
    return () =>
      window.removeEventListener(
        'rivergrand:visit-sync-needed',
        refetchConfirmation
      );
  }, []);

  useEffect(() => {
    if (!isDsp) return;
    const refetchConfirmation = () => {
      void queryClient.invalidateQueries({
        queryKey: careSessionQueryKey.myConfirmation()
      });
    };
    socket.on('connect', refetchConfirmation);
    return () => {
      socket.off('connect', refetchConfirmation);
    };
  }, [isDsp]);

  const handleRespond = (response: 'CONFIRMED' | 'DENIED') => {
    if (!confirmation) return;
    respond(
      { confirmationId: confirmation.id, payload: { response } },
      {
        onSuccess: () => {
          setIsOpen(false);
        }
      }
    );
  };

  const isExisting = confirmation?.role === 'EXISTING_DSP';
  const isThreeToOne = confirmation?.staffingRatio === 'THREE_TO_ONE';
  const title = isThreeToOne
    ? t('newShift.threeToOne.confirmTitle')
    : t(
        isExisting
          ? 'newShift.twoToOne.existingTitle'
          : 'newShift.twoToOne.confirmTitle'
      );
  const message = isThreeToOne
    ? t('newShift.threeToOne.confirmMessage')
    : t(
        isExisting
          ? 'newShift.twoToOne.existingMessage'
          : 'newShift.twoToOne.confirmMessage'
      );

  return (
    <>
      {children}
      {confirmation ? (
        <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title={title}>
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
      ) : null}
    </>
  );
};

export default TwoToOneConfirmationProvider;
