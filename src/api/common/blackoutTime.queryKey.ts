export const blackoutTimeQueryKeyMap = {
  all: ['blackout-times'] as const,
  list: () => [...blackoutTimeQueryKeyMap.all, 'list'] as const,
  detail: (id: string) =>
    [...blackoutTimeQueryKeyMap.all, 'detail', id] as const,
  pendingExceptions: () =>
    [...blackoutTimeQueryKeyMap.all, 'exceptions', 'pending'] as const,
  resolveException: (token: string) =>
    [...blackoutTimeQueryKeyMap.all, 'exceptions', 'resolve', token] as const
};
