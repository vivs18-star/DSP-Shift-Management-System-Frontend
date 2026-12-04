import { useState } from 'react';

import { useGetClientCareChangeEvents } from '@api/careChangeAcknowledgements';
import { formatDateTime12Hour } from '@helper/dateUtils';
import Button from '@lib/Common/Button';
import { useTranslation } from 'react-i18next';

import CareChangeEngagementModal from './CareChangeEngagementModal';

type ClientCareChangeHistoryProps = {
  clientId: string;
  clientName: string;
};

const ClientCareChangeHistory = ({
  clientId,
  clientName
}: ClientCareChangeHistoryProps) => {
  const { t } = useTranslation('clients');
  const { data: events = [], isLoading } = useGetClientCareChangeEvents(
    clientId,
    Boolean(clientId)
  );
  const [engagementEventId, setEngagementEventId] = useState<string | null>(
    null
  );

  const activeEvents = events.filter((event) => !event.supersededAt);

  if (isLoading) {
    return (
      <p className="text-sm text-muted-foreground">
        {t('careChange.loading', { defaultValue: 'Loading care changes…' })}
      </p>
    );
  }

  if (activeEvents.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {t('careChange.empty', {
          defaultValue: 'No care change events recorded for this client yet.'
        })}
      </p>
    );
  }

  return (
    <>
      <ul className="divide-y divide-border rounded-lg border border-border">
        {activeEvents.slice(0, 8).map((event) => (
          <li
            key={event.id}
            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm"
          >
            <div>
              <span className="font-medium text-foreground">
                {t('careChange.eventLabel', {
                  defaultValue: 'Care information update'
                })}
              </span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {formatDateTime12Hour(event.createdAt)}
              </span>
            </div>
            <Button
              type="button"
              variant="none"
              className="text-primary text-sm font-semibold underline-offset-2 hover:underline"
              title={t('careChange.viewEngagement', {
                defaultValue: 'DSP status'
              })}
              onClick={() => setEngagementEventId(event.id)}
            />
          </li>
        ))}
      </ul>
      <CareChangeEngagementModal
        isOpen={Boolean(engagementEventId)}
        onClose={() => setEngagementEventId(null)}
        eventId={engagementEventId}
        clientName={clientName}
      />
    </>
  );
};

export default ClientCareChangeHistory;
