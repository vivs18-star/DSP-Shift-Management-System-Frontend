export const NOTIFICATION_TEMPLATE_KEYS = {
  NOTIFICATION_TEMPLATE_LIST: 'notificationTemplateList',
  NOTIFICATION_TEMPLATE_AVAILABILITY: 'notificationTemplateAvailability',
  NOTIFICATION_TEMPLATE_CATALOG: 'notificationTemplateCatalog',
  NOTIFICATION_TEMPLATE_BUILDER_OPTIONS: 'notificationTemplateBuilderOptions'
} as const;

export const notificationTemplateQueryKeyMap = {
  notificationTemplateList: (params?: object) => [
    NOTIFICATION_TEMPLATE_KEYS.NOTIFICATION_TEMPLATE_LIST,
    params
  ],
  notificationTemplateAvailability: () => [
    NOTIFICATION_TEMPLATE_KEYS.NOTIFICATION_TEMPLATE_AVAILABILITY
  ],
  notificationTemplateCatalog: () => [
    NOTIFICATION_TEMPLATE_KEYS.NOTIFICATION_TEMPLATE_CATALOG
  ],
  notificationTemplateBuilderOptions: (params?: object) => [
    NOTIFICATION_TEMPLATE_KEYS.NOTIFICATION_TEMPLATE_BUILDER_OPTIONS,
    params
  ]
};
