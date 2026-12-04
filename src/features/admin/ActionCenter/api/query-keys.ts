export const ACTION_ITEM_KEY_NAME = {
  LIST: 'action-items-list',
  ALERT_GROUP_SUMMARY: 'action-items-alert-group-summary',
  DETAIL: 'action-item-detail'
};

export const actionItemQueryKeyMap = {
  list: (filters?: object) =>
    [ACTION_ITEM_KEY_NAME.LIST, filters].filter((item) => item !== undefined),
  alertGroupSummary: (filters?: object) =>
    [ACTION_ITEM_KEY_NAME.ALERT_GROUP_SUMMARY, filters].filter(
      (item) => item !== undefined
    ),
  detail: (id: string) => [ACTION_ITEM_KEY_NAME.DETAIL, id]
};
