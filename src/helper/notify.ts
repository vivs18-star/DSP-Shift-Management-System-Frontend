import { NOTIFICATION_EVENTS } from '@constant/index';
import { createNotification } from '@features/Caregiver/NewShift/services/createNotification.service';

import i18n from '@/i18n';

import { buildShiftRunningMessage } from './notificationFormat';

function getNotificationTitle(event: keyof typeof NOTIFICATION_EVENTS): string {
  if (
    event === NOTIFICATION_EVENTS.SHIFT_RUNNING_REMINDER ||
    event === NOTIFICATION_EVENTS.SHIFT_IS_RUNNING
  ) {
    return i18n.t('shiftRunning.title', { ns: 'notifications' });
  }
  if (event === NOTIFICATION_EVENTS.GEOFENCE_ALERT) {
    return i18n.t('events.geofenceAlert', { ns: 'notifications' });
  }
  if (event === NOTIFICATION_EVENTS.CLOCK_OUT_REMINDER) {
    return i18n.t('events.clockOutReminder', { ns: 'notifications' });
  }
  return i18n.t('events.generic', { ns: 'notifications' });
}

export async function notify(
  event: keyof typeof NOTIFICATION_EVENTS,
  message: string,
  options?: {
    clientName?: string;
    elapsedMinutes?: number;
    visitId?: string;
  }
) {
  const resolvedMessage =
    (event === NOTIFICATION_EVENTS.SHIFT_RUNNING_REMINDER ||
      event === NOTIFICATION_EVENTS.SHIFT_IS_RUNNING) &&
    options?.elapsedMinutes !== undefined
      ? buildShiftRunningMessage(
          options.clientName ??
            i18n.t('shiftRunning.clientFallback', { ns: 'notifications' }),
          options.elapsedMinutes
        )
      : message;

  await createNotification({
    message: resolvedMessage,
    event,
    title: getNotificationTitle(event),
    visitId: options?.visitId
  });
}
