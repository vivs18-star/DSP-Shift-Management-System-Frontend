export const SAVED_REPORTS_QUERY_KEYS = {
  all: ['saved-reports'] as const,
  folders: () => [...SAVED_REPORTS_QUERY_KEYS.all, 'folders'] as const,
  catalog: () => [...SAVED_REPORTS_QUERY_KEYS.all, 'catalog'] as const,
  dashboard: () => [...SAVED_REPORTS_QUERY_KEYS.all, 'dashboard'] as const,
  list: (folderId?: string) =>
    [...SAVED_REPORTS_QUERY_KEYS.all, 'list', folderId ?? 'all'] as const,
  detail: (id: string) =>
    [...SAVED_REPORTS_QUERY_KEYS.all, 'detail', id] as const
};
