export const GROUP_KEYS_NAME = {
  LIST: 'groupList',
  GET_GROUP_BY_ID: 'getGroupById',
  CREATE_GROUP: 'createGroup',
  UPDATE_GROUP: 'updateGroup',
  DELETE_GROUP: 'deleteGroup'
};

export const groupQueryKeyMap = {
  groupList: (params?: object) =>
    [GROUP_KEYS_NAME.LIST, params].filter((item) => item !== undefined),
  getGroupById: (id: string) => [GROUP_KEYS_NAME.GET_GROUP_BY_ID, id],
  createGroup: () => [GROUP_KEYS_NAME.CREATE_GROUP],
  updateGroup: (id: string) => [GROUP_KEYS_NAME.UPDATE_GROUP, id],
  deleteGroup: () => [GROUP_KEYS_NAME.DELETE_GROUP]
};
