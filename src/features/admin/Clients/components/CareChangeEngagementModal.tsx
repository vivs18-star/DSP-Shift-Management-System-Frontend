import { useEffect, useState } from 'react';

import { useGetCareChangeEngagement } from '@api/careChangeAcknowledgements';
import { formatDateTime12Hour } from '@helper/dateUtils';
import Modal from '@lib/Common/Modal';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import CareChangeDiffView from '@features/Caregiver/CareChange/CareChangeDiffView';

type CareChangeEngagementModalProps = {
  isOpen: boolean;
  onClose: () => void;
  eventId: string | null;
  clientName?: string;
};

type EngagementBucket = 'pending' | 'acknowledged';

const CareChangeEngagementModal = ({
  isOpen,
  onClose,
  eventId,
  clientName = 'Client'
}: CareChangeEngagementModalProps) => {
  const { t } = useTranslation(['clients', 'common']);
  const id = eventId || '';
  const { data: engagement, isLoading } = useGetCareChangeEngagement(
    id,
    isOpen && Boolean(id)
  );
  const [bucket, setBucket] = useState<EngagementBucket>('pending');

  useEffect(() => {
    if (isOpen) setBucket('pending');
  }, [isOpen, eventId]);

  const pendingUsers = engagement?.pending ?? [];
  const acknowledgedUsers = engagement?.acknowledged ?? [];
  const activeUsers =
    bucket === 'pending' ? pendingUsers : acknowledgedUsers;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('clients:careChange.engagementTitle', {
        defaultValue: 'DSP acknowledgement status'
      })}
      width="lg"
      parentClassName="z-[110]"
    >
      {isLoading || !engagement ? (
        <div className="py-10 text-center text-sm text-muted-foreground">
          {t('common:loading', { defaultValue: 'Loading...' })}
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          <CareChangeDiffView
            clientName={clientName}
            changeFields={engagement.changeFields}
            carePlanDiff={engagement.carePlanDiff}
          />

          <div className="flex flex-wrap gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setBucket('pending')}
              className={clsx(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors',
                bucket === 'pending'
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border bg-muted text-foreground hover:bg-muted/80'
              )}
            >
              {t('clients:careChange.pending', { defaultValue: 'Pending' })}
              <span className="font-semibold">{pendingUsers.length}</span>
            </button>
            <button
              type="button"
              onClick={() => setBucket('acknowledged')}
              className={clsx(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors',
                bucket === 'acknowledged'
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border bg-muted text-foreground hover:bg-muted/80'
              )}
            >
              {t('clients:careChange.acknowledged', {
                defaultValue: 'Acknowledged'
              })}
              <span className="font-semibold">{acknowledgedUsers.length}</span>
            </button>
          </div>

          <div className="max-h-48 space-y-2 overflow-y-auto">
            {activeUsers.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t('clients:careChange.noUsersInBucket', {
                  defaultValue: 'No DSPs in this list.'
                })}
              </p>
            ) : (
              activeUsers.map((user) => (
                <div
                  key={user.userId}
                  className="rounded-lg border border-border p-2.5"
                >
                  <p className="text-sm font-medium text-foreground">
                    {user.firstName} {user.lastName}
                  </p>
                  {user.acknowledgedAt ? (
                    <p className="text-xs text-muted-foreground">
                      {t('clients:careChange.acknowledgedAt', {
                        defaultValue: 'Acknowledged {{date}}',
                        date: formatDateTime12Hour(user.acknowledgedAt)
                      })}
                    </p>
                  ) : null}
                </div>
              ))
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            {t('clients:careChange.eventTime', {
              defaultValue: 'Change recorded {{date}}',
              date: formatDateTime12Hour(engagement.createdAt)
            })}
          </p>
        </div>
      )}
    </Modal>
  );
};

export default CareChangeEngagementModal;
