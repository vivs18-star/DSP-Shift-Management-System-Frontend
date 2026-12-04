export const rolesQueryKeyMap = {
  all: [{ scope: 'roles' }] as const,
  lists: () => [{ ...rolesQueryKeyMap.all[0], entity: 'list' }] as const,
  list: (params: object) =>
    [{ ...rolesQueryKeyMap.lists()[0], params }] as const,
  details: () => [{ ...rolesQueryKeyMap.all[0], entity: 'detail' }] as const,
  detail: (id: string) => [{ ...rolesQueryKeyMap.details()[0], id }] as const,
  permissions: (id: string) =>
    [{ ...rolesQueryKeyMap.detail(id)[0], aspect: 'permissions' }] as const,
  notificationEmails: () =>
    [{ ...rolesQueryKeyMap.all[0], aspect: 'notification-emails' }] as const
};
