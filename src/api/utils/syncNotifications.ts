import { NOTIFICATION_KEYS_LIST } from '@api/common/notification.query.key';
import { queryClient } from '@api/QueryProvider';
import { notificationRepository } from '@api/repositories/notification';
import { tokenStorage } from '@api/tokenStorage';
import {
  NotificationDTO,
  NotificationIDBSchema
} from '@api/types/notification.dto';
import { isApiCanceledError } from '@api/utils/apiErrors';

import { mergeNotifications, resetNotifications } from '@/db';
import { secureDB } from '@/db/secureDataBase';

const SYNC_PAGE_SIZE = 20;

const toIdbNotifications = (
  notifications: NotificationDTO[]
): NotificationIDBSchema[] =>
  notifications
    .map((notification): NotificationIDBSchema | undefined => {
      if (!notification?.id) {
        return undefined;
      }

      const { id, title, message, event, status, channel, createdAt } =
        notification;

      return {
        id,
        title,
        message,
        event,
        status,
        isChanged: 0,
        channel,
        createdAt
      };
    })
    .filter(
      (notification): notification is NotificationIDBSchema =>
        notification !== undefined
    );

export const syncNotifications = async () => {
  try {
    const accessToken = await tokenStorage.getAccessToken();
    if (!accessToken) {
      return;
    }

    const notifications = await downloadNotifications();
    if (notifications.length > 0) {
      await mergeNotifications(toIdbNotifications(notifications));
    }

    await secureDB.setMeta('lastNotificationSyncAt', new Date().toISOString());

    queryClient.invalidateQueries({
      queryKey: [NOTIFICATION_KEYS_LIST.GET_LOCAL_NOTIFICATIONS]
    });
    queryClient.invalidateQueries({
      queryKey: [NOTIFICATION_KEYS_LIST.UNREAD_NOTIFICATION_COUNT]
    });
  } catch (error) {
    if (isApiCanceledError(error)) {
      return;
    }
    throw error;
  }
};

export const downloadNotifications = async (): Promise<NotificationDTO[]> => {
  const lastNotificationSync = await secureDB.getMeta<string>(
    'lastNotificationSyncAt'
  );

  const time = lastNotificationSync
    ? new Date(lastNotificationSync).getTime()
    : null;

  if (time) {
    const response =
      await notificationRepository.getNotificationsAfterTime(time);
    const payload = response.data as unknown as NotificationDTO[];
    return Array.isArray(payload) ? payload : [];
  }

  const response = await notificationRepository.getAllNotifications({
    page: 1,
    limit: SYNC_PAGE_SIZE
  });

  const payload = response.data as unknown as
    | { data: NotificationDTO[] }
    | NotificationDTO[];

  return Array.isArray(payload) ? payload : (payload.data ?? []);
};

export const resyncNotificationsForLanguageChange = async () => {
  const accessToken = await tokenStorage.getAccessToken();
  if (!accessToken) {
    return;
  }

  const response = await notificationRepository.getAllNotifications({
    all: true
  });
  const payload = response.data as unknown as
    | { data: NotificationDTO[] }
    | NotificationDTO[];
  const notifications = Array.isArray(payload) ? payload : (payload.data ?? []);

  await resetNotifications(toIdbNotifications(notifications));
  await secureDB.setMeta('lastNotificationSyncAt', new Date().toISOString());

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
