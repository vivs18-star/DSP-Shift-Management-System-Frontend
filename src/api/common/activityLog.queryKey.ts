export const ACTIVITY_LOG_KEYS_NAME = {
  LIST: 'activityLogList'
};

export const activityLogQueryKeyMap = {
  getAll: (params?: object) =>
    [ACTIVITY_LOG_KEYS_NAME.LIST, params].filter((item) => item !== undefined),
  getById: (id: string) => ['getActivityLogById', id]
};
