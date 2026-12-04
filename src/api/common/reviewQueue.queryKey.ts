export const reviewQueueQueryKeyMap = {
  all: () => ['review-queue'] as const,
  list: (params: object) => ['review-queue', 'list', params] as const,
  detail: (id: string) => ['review-queue', 'detail', id] as const,
  assignees: () => ['review-queue', 'assignees'] as const
};
