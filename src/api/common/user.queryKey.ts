export const USER_KEYS_NAME = {
  LIST: 'userList',
  CREATE_USER: 'createUser',
  INVITE_USER: 'inviteUser',
  REINVITE_USER: 'reinviteUser',
  GET_USER_BY_ID: 'getUserById',
  GET_MANY_USER_BY_IDS: 'getManyUserByIds',
  UPDATE_USER: 'updateUser',
  DELETE_USER: 'deleteUser',
  GET_DSP_CLIENTS: 'getDSPClients',
  MY_PROFILE_IMAGE: 'myProfileImage',
  MY_PROFILE: 'myProfile',
  MY_NOTIFICATION_PREFERENCES: 'myNotificationPreferences',
  MY_SECURITY_SETTINGS: 'mySecuritySettings',
  MY_LANGUAGE_PREFERENCE: 'myLanguagePreference',
  MY_DISPLAY_PREFERENCES: 'myDisplayPreferences',
  MY_COMMUNICATION_PREFERENCES: 'myCommunicationPreferences',
  MY_WELCOME_PREFERENCES: 'myWelcomePreferences'
};

export const userQueryKeyMap = {
  userList: (params?: object) =>
    [USER_KEYS_NAME.LIST, params].filter((item) => item !== undefined),

  createUser: () => [USER_KEYS_NAME.CREATE_USER],
  inviteUser: () => [USER_KEYS_NAME.INVITE_USER],
  reinviteUser: () => [USER_KEYS_NAME.REINVITE_USER],
  getUserById: (id: string) => [USER_KEYS_NAME.GET_USER_BY_ID, id],
  getManyUserByIds: (ids: string[]) => [USER_KEYS_NAME.GET_USER_BY_ID, ids],
  updateUser: (id: string) => [USER_KEYS_NAME.UPDATE_USER, id],
  deleteUser: () => [USER_KEYS_NAME.DELETE_USER],
  getDSPClients: (id: string) => [USER_KEYS_NAME.GET_DSP_CLIENTS, id],
  myProfile: () => [USER_KEYS_NAME.MY_PROFILE] as const,
  myNotificationPreferences: () =>
    [USER_KEYS_NAME.MY_NOTIFICATION_PREFERENCES] as const,
  mySecuritySettings: () => [USER_KEYS_NAME.MY_SECURITY_SETTINGS] as const,
  myLanguagePreference: () => [USER_KEYS_NAME.MY_LANGUAGE_PREFERENCE] as const,
  myDisplayPreferences: () => [USER_KEYS_NAME.MY_DISPLAY_PREFERENCES] as const,
  myCommunicationPreferences: () =>
    [USER_KEYS_NAME.MY_COMMUNICATION_PREFERENCES] as const,
  myWelcomePreferences: () => [USER_KEYS_NAME.MY_WELCOME_PREFERENCES] as const,
  myProfileImage: (fileId?: string) =>
    [USER_KEYS_NAME.MY_PROFILE_IMAGE, fileId ?? 'stream'] as const
};
