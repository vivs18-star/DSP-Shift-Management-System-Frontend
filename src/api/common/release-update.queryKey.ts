export const releaseUpdateQueryKeyMap = {
  all: ['releaseUpdates'] as const,
  unseen: () => [...releaseUpdateQueryKeyMap.all, 'unseen'] as const,
  list: () => [...releaseUpdateQueryKeyMap.all, 'list'] as const,
  admin: (params?: object) =>
    [...releaseUpdateQueryKeyMap.all, 'admin', params ?? {}] as const,
  adminRelease: (releaseId: string) =>
    [...releaseUpdateQueryKeyMap.all, 'admin', 'release', releaseId] as const
};
