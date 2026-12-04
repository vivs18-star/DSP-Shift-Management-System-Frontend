export const organizationQueryKeyMap = {
    all: ['system-settings'] as const,
    getSettings: () => [...organizationQueryKeyMap.all, 'get'] as const,
    updateSettings: () => [...organizationQueryKeyMap.all, 'update'] as const,
};
