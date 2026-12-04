export const emergencyPlanQueryKeyMap = {
  list: (clientId?: string) =>
    ['emergency-plans', 'list', clientId ?? 'all'] as const,
  detail: (id: string) => ['emergency-plans', 'detail', id] as const
};
