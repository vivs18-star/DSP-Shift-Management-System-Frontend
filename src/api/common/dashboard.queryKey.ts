export const dashboardQueryKeyMap = {
  stats: () => ['dashboard-stats'],
  layout: () => ['dashboard-layout'],
  widgetCatalog: () => ['dashboard-widget-catalog'],
  manageRoles: () => ['dashboard-manage-roles'],
  manageUsers: () => ['dashboard-manage-users'],
  manageLayout: (scope: string, scopeKey: string) => [
    'dashboard-manage-layout',
    scope,
    scopeKey
  ]
};
