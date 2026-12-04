export const developerApplicationsQueryKeyMap = {
  all: () => ['developer-applications'] as const,
  list: () => ['developer-applications', 'list'] as const,
  detail: (id: string) => ['developer-applications', 'detail', id] as const
};
