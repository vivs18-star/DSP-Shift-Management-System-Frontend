export const CARE_COORDINATOR_KEYS = {
  LIST: 'careCoordinatorList',
  DETAIL: 'careCoordinatorDetail'
} as const;

export const careCoordinatorQueryKeyMap = {
  list: (params?: object) =>
    [CARE_COORDINATOR_KEYS.LIST, params].filter((item) => item !== undefined),
  detail: (id: string) => [CARE_COORDINATOR_KEYS.DETAIL, id]
};
