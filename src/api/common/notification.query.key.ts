export const NOTIFICATION_KEYS_LIST = {
  NOTIFICATION_AFTER_TIME: 'notificationAfterTime',
  ALL_NOTIFICATIONS: 'allNotifications',
  GET_LOCAL_NOTIFICATIONS: 'getLocalNotifications',
  UNREAD_NOTIFICATION_COUNT: 'unreadNotificationCount',
  EVENT_GROUP_SUMMARIES: 'notificationEventGroupSummaries'
};

export const notificationQueryKeyMap = {
  notificationAfterTime: (timestamp: number | null) =>
    [NOTIFICATION_KEYS_LIST.NOTIFICATION_AFTER_TIME, timestamp].filter(
      (item) => item !== undefined
    ),
  allNotifications: () => [NOTIFICATION_KEYS_LIST.ALL_NOTIFICATIONS],
  getLocalNotifications: () => [NOTIFICATION_KEYS_LIST.GET_LOCAL_NOTIFICATIONS],
  unreadNotificationCount: () => [
    NOTIFICATION_KEYS_LIST.UNREAD_NOTIFICATION_COUNT
  ],
  eventGroupSummaries: () => [NOTIFICATION_KEYS_LIST.EVENT_GROUP_SUMMARIES]
};
