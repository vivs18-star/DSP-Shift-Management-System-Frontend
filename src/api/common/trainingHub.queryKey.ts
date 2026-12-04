export const TRAINING_HUB_KEYS_NAME = {
  ADMIN_LIST: 'trainingHubAdminList',
  ADMIN_DETAIL: 'trainingHubAdminDetail',
  LEARNER_LIST: 'trainingHubLearnerList',
  LEARNER_RECENT: 'trainingHubLearnerRecent',
  LEARNER_DETAIL: 'trainingHubLearnerDetail',
  LEARNER_MEDIA: 'trainingHubLearnerMedia',
  ADMIN_PREVIEW_MEDIA: 'trainingHubAdminPreviewMedia'
};

export const trainingHubQueryKeyMap = {
  adminList: (params?: object) =>
    [TRAINING_HUB_KEYS_NAME.ADMIN_LIST, params ?? {}] as const,
  adminDetail: (id: string) =>
    [TRAINING_HUB_KEYS_NAME.ADMIN_DETAIL, id] as const,
  learnerList: (params?: object) =>
    [TRAINING_HUB_KEYS_NAME.LEARNER_LIST, params ?? {}] as const,
  learnerRecent: (limit = 8) =>
    [TRAINING_HUB_KEYS_NAME.LEARNER_RECENT, limit] as const,
  learnerDetail: (id: string) =>
    [TRAINING_HUB_KEYS_NAME.LEARNER_DETAIL, id] as const,
  learnerMedia: (id: string) =>
    [TRAINING_HUB_KEYS_NAME.LEARNER_MEDIA, id] as const,
  adminPreviewMedia: (id: string) =>
    [TRAINING_HUB_KEYS_NAME.ADMIN_PREVIEW_MEDIA, id] as const
};
