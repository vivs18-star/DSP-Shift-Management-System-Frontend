export const ANNOUNCEMENT_KEYS_NAME = {
  LIST: 'announcementList',
  DETAIL: 'announcementDetail',
  VIEWERS: 'announcementViewers',
  REACTIONS: 'announcementReactions',
  COMMENTS: 'announcementComments',
  MY_LIST: 'myAnnouncements',
  PENDING_ACKNOWLEDGEMENTS: 'announcementPendingAcknowledgements',
  DASHBOARD_SUMMARY: 'announcementDashboardSummary',
  ENGAGEMENT: 'announcementEngagement'
};

export const announcementQueryKeyMap = {
  list: (params?: object) =>
    [ANNOUNCEMENT_KEYS_NAME.LIST, params ?? {}] as const,
  detail: (id: string) => [ANNOUNCEMENT_KEYS_NAME.DETAIL, id] as const,
  viewers: (id: string) => [ANNOUNCEMENT_KEYS_NAME.VIEWERS, id] as const,
  reactions: (id: string) => [ANNOUNCEMENT_KEYS_NAME.REACTIONS, id] as const,
  comments: (id: string) => [ANNOUNCEMENT_KEYS_NAME.COMMENTS, id] as const,
  myList: () => [ANNOUNCEMENT_KEYS_NAME.MY_LIST] as const,
  pendingAcknowledgements: () =>
    [ANNOUNCEMENT_KEYS_NAME.PENDING_ACKNOWLEDGEMENTS] as const,
  dashboardSummary: (limit = 5) =>
    [ANNOUNCEMENT_KEYS_NAME.DASHBOARD_SUMMARY, limit] as const,
  engagement: (id: string) => [ANNOUNCEMENT_KEYS_NAME.ENGAGEMENT, id] as const
};
