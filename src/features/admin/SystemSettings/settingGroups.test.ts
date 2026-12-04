import { describe, expect, it } from 'vitest';

import {
  filterSettingsByName,
  findGroupKey,
  groupVisibleTabs,
  rememberedTabKey,
  SETTING_GROUPS
} from './settingGroups';

const labeled = (key: string, label: string) => ({ key, label });

describe('groupVisibleTabs', () => {
  it('sorts each group by label and drops tabs the viewer cannot see', () => {
    const grouped = groupVisibleTabs([
      labeled('SCHOOL', 'Schools'),
      labeled('DSP_TYPE', 'DSP Types'),
      labeled('CC_TYPE', 'CC Types'),
      labeled('NOTIFICATION_EMAILS', 'Notification Emails'),
      labeled('NOTIFICATIONS', 'Notifications'),
      labeled('ORGANIZATION_RULES', 'Organization Rules')
    ]);

    expect(grouped.map((group) => group.key)).toEqual(['people', 'operations']);
    expect(grouped[0]?.tabs.map((tab) => tab.key)).toEqual([
      'CC_TYPE',
      'DSP_TYPE',
      'SCHOOL'
    ]);
    expect(grouped[1]?.tabs.map((tab) => tab.label)).toEqual([
      'Notification Emails',
      'Notifications',
      'Organization Rules'
    ]);
  });

  it('assigns every setting tab to one group', () => {
    const seen = new Set<string>();
    for (const group of SETTING_GROUPS) {
      for (const key of group.tabKeys) {
        expect(seen.has(key)).toBe(false);
        seen.add(key);
      }
    }
    expect(seen.size).toBe(23);
  });
});

describe('rememberedTabKey', () => {
  const tabs = [{ key: 'CC_TYPE' }, { key: 'SCHOOL' }];

  it('returns the stored chip when it is still in the group', () => {
    expect(rememberedTabKey(tabs, 'SCHOOL')).toBe('SCHOOL');
  });

  it('falls back to the first chip when nothing is stored', () => {
    expect(rememberedTabKey(tabs, undefined)).toBe('CC_TYPE');
    expect(rememberedTabKey(tabs, 'NOTIFICATIONS')).toBe('CC_TYPE');
  });
});

describe('filterSettingsByName', () => {
  const tabs = [
    labeled('DSP_TYPE', 'DSP Types'),
    labeled('SCHOOL', 'Schools'),
    labeled('DSP_STATUS', 'DSP Statuses')
  ];

  it('matches setting names and sorts them', () => {
    expect(filterSettingsByName(tabs, 'dsp').map((tab) => tab.label)).toEqual([
      'DSP Statuses',
      'DSP Types'
    ]);
  });

  it('returns every tab when the query is blank', () => {
    expect(filterSettingsByName(tabs, '   ')).toEqual(tabs);
  });
});

describe('findGroupKey', () => {
  it('finds the group that owns a tab', () => {
    const groups = groupVisibleTabs([
      labeled('TAG', 'Tags'),
      labeled('HOURS_POOL', 'Hours Pools')
    ]);
    expect(findGroupKey(groups, 'HOURS_POOL')).toBe('care');
    expect(findGroupKey(groups, 'TAG')).toBe('records');
  });
});
