export const SETTING_GROUPS = [
  {
    key: 'people',
    tabKeys: ['CC_TYPE', 'CLIENT_STATUS', 'DSP_STATUS', 'DSP_TYPE', 'SCHOOL']
  },
  {
    key: 'care',
    tabKeys: [
      'CARE_PLAN_OPTION',
      'CARE_PLAN_CATEGORY',
      'CARE_PLAN_RENEWAL',
      'EMERGENCY_PLAN',
      'HOURS_POOL',
      'INCIDENT_KEYWORD',
      'REMINDERS',
      'UPDATE_CARE_AVAILABILITY'
    ]
  },
  {
    key: 'records',
    tabKeys: ['CLIENT_FILE_TYPES', 'FORM_FOLDER', 'TAG']
  },
  {
    key: 'operations',
    tabKeys: [
      'COMPLETED_SHIFTS_LOCK_TIMER',
      'DSP_VIEW_EDITOR',
      'EXPIRATION_ALERTS',
      'FAMILY_PORTAL',
      'NOTIFICATION_EMAILS',
      'NOTIFICATIONS',
      'ORGANIZATION_RULES'
    ]
  }
] as const;

export type SettingGroupKey = (typeof SETTING_GROUPS)[number]['key'];

export type SettingTabKey = (typeof SETTING_GROUPS)[number]['tabKeys'][number];

export const compareSettingLabels = (left: string, right: string): number =>
  left.localeCompare(right, undefined, { sensitivity: 'base' });

/** Match setting titles only. Descriptions and list items are ignored. */
export const filterSettingsByName = <T extends { label: string }>(
  tabs: T[],
  query: string
): T[] => {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return tabs;
  return tabs
    .filter((tab) => tab.label.toLocaleLowerCase().includes(needle))
    .sort((left, right) => compareSettingLabels(left.label, right.label));
};

export const groupVisibleTabs = <T extends { key: string; label: string }>(
  tabs: T[]
): { key: SettingGroupKey; tabs: T[] }[] => {
  const byKey = new Map(tabs.map((tab) => [tab.key, tab]));

  return SETTING_GROUPS.map((group) => ({
    key: group.key,
    tabs: group.tabKeys
      .map((key) => byKey.get(key))
      .filter((tab): tab is T => Boolean(tab))
      .sort((left, right) => compareSettingLabels(left.label, right.label))
  })).filter((group) => group.tabs.length > 0);
};

export const findGroupKey = (
  groups: { key: SettingGroupKey; tabs: { key: string }[] }[],
  tabKey: string
): SettingGroupKey | undefined =>
  groups.find((group) => group.tabs.some((tab) => tab.key === tabKey))?.key;

/** Last chip for a group, or the first alphabetical chip when none is stored. */
export const rememberedTabKey = (
  tabs: { key: string }[],
  remembered: string | undefined
): string | undefined => {
  if (remembered && tabs.some((tab) => tab.key === remembered)) {
    return remembered;
  }
  return tabs[0]?.key;
};
