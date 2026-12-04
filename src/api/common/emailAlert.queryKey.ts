export const EMAIL_ALERT_KEYS = {
  EMAIL_ALERT_LIST: 'email-alert-list',
  EMAIL_ALERT_RECIPIENT_OPTIONS: 'email-alert-recipient-options',
  EMAIL_ALERT_DELIVERY_LOGS: 'email-alert-delivery-logs',
  HARD_CODED_EMAIL_ALERTS: 'hard-coded-email-alerts',
  HARD_CODED_EMAIL_ALERT_DELIVERY_LOGS: 'hard-coded-email-alert-delivery-logs'
};

export const emailAlertQueryKeyMap = {
  emailAlertList: (params?: object) => [
    EMAIL_ALERT_KEYS.EMAIL_ALERT_LIST,
    params ?? {}
  ],
  recipientOptions: () => [EMAIL_ALERT_KEYS.EMAIL_ALERT_RECIPIENT_OPTIONS],
  deliveryLogs: (id: string, params?: object) => [
    EMAIL_ALERT_KEYS.EMAIL_ALERT_DELIVERY_LOGS,
    id,
    params ?? {}
  ],
  hardCodedAlerts: () => [EMAIL_ALERT_KEYS.HARD_CODED_EMAIL_ALERTS],
  hardCodedDeliveryLogs: (key: string, params?: object) => [
    EMAIL_ALERT_KEYS.HARD_CODED_EMAIL_ALERT_DELIVERY_LOGS,
    key,
    params ?? {}
  ]
};
