import { NOTIFICATION_KEYS_LIST } from '@api/common/notification.query.key';
import { queryClient } from '@api/QueryProvider';
import { notificationRepository } from '@api/repositories/notification';
import { NotificationIDBSchema } from '@api/types/notification.dto';
import { syncNotifications } from '@api/utils/syncNotifications';
import { NOTIFICATION_EVENTS } from '@constant/index';

import { secureDB } from '@/db/secureDataBase';

export const createNotification = async ({
  title,
  message,
  event,
  visitId
}: {
  title: string;
  message: string;
  event: keyof typeof NOTIFICATION_EVENTS;
  visitId?: string;
}) => {
  const notificationPayload: Omit<NotificationIDBSchema, 'id'> = {
    title,
    message,
    event,
    createdAt: new Date().toISOString(),
    isChanged: 0,
    status: 'UNREAD',
    ...(visitId ? { visitId } : {})
  };

  if (navigator.onLine) {
    await notificationRepository.createNotification(
      notificationPayload as NotificationIDBSchema
    );
    await syncNotifications();
  } else {
    await secureDB.add('notifications', notificationPayload);
  }

  queryClient.invalidateQueries({
    queryKey: [NOTIFICATION_KEYS_LIST.GET_LOCAL_NOTIFICATIONS]
  });
  queryClient.invalidateQueries({
    queryKey: [NOTIFICATION_KEYS_LIST.ALL_NOTIFICATIONS]
  });
  queryClient.invalidateQueries({
    queryKey: [NOTIFICATION_KEYS_LIST.UNREAD_NOTIFICATION_COUNT]
  });
};
