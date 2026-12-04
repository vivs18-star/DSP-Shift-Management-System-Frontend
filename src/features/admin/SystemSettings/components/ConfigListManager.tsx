import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { USER_ROLE } from '@api/types/user.dto';
import NotificationWhitelistReminderBanner from '@components/NotificationWhitelistReminderBanner';
import { SYSTEM_CONFIG_CATEGORY } from '@constant/index';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';

import {
  filterSettingsByName,
  findGroupKey,
  groupVisibleTabs,
  rememberedTabKey,
  SETTING_GROUPS,
  type SettingGroupKey,
  type SettingTabKey
} from '../settingGroups';

import CareAvailabilitySettingsTab from './CareAvailabilitySettingsTab';
import CarePlanCategoriesTab from './CarePlanCategoriesTab';
import CarePlanOptionsTab from './CarePlanOptionsTab';
import CarePlanRenewalTab from './CarePlanRenewalTab';
import ClientFileTypesTab from './ClientFileTypesTab';
import CompletedShiftsLockTimerTab from './CompletedShiftsLockTimerTab';
import ConfigListTab from './ConfigListTab';
import DspViewEditorTab from './DspViewEditorTab';
import EmergencyPlansTab from './EmergencyPlansTab';
import ExpirationAlertsTab from './ExpirationAlertsTab';
import FamilyPortalTab from './FamilyPortalTab';
import FormFoldersTab from './FormFoldersTab';
import HoursPoolsTab from './HoursPoolsTab';
import NotificationEmailsTab from './NotificationEmailsTab';
import NotificationsTab from './NotificationsTab';
import OrganizationRulesTab from './OrganizationRulesTab';
import RemindersTab from './RemindersTab';
import TagsTab from './TagsTab';

type TabEntry =
  | {
      key: string;
      custom?: undefined;
    }
  | {
      key: 'TAG' | 'NOTIFICATIONS';
      custom: 'tags' | 'notifications';
    }
  | {
      key: 'FORM_FOLDER';
      custom: 'formFolders';
    }
  | {
      key: 'REMINDERS';
      custom: 'reminders';
    }
  | {
      key: 'NOTIFICATION_EMAILS';
      custom: 'notificationEmails';
    }
  | {
      key: 'EXPIRATION_ALERTS';
      custom: 'expirationAlerts';
    }
  | {
      key: 'CLIENT_FILE_TYPES';
      custom: 'clientFileTypes';
    }
  | {
      key: 'ORGANIZATION_RULES';
      custom: 'organizationRules';
    }
  | {
      key: 'CARE_PLAN_RENEWAL';
      custom: 'carePlanRenewal';
    }
  | {
      key: 'EMERGENCY_PLAN';
      custom: 'emergencyPlans';
    }
  | {
      key: 'CARE_PLAN_OPTION';
      custom: 'carePlanOptions';
    }
  | {
      key: 'CARE_PLAN_CATEGORY';
      custom: 'carePlanCategories';
    }
  | {
      key: 'DSP_VIEW_EDITOR';
      custom: 'dspViewEditor';
    }
  | {
      key: 'FAMILY_PORTAL';
      custom: 'familyPortal';
    }
  | {
      key: 'HOURS_POOL';
      custom: 'hoursPools';
    }
  | {
      key: 'UPDATE_CARE_AVAILABILITY';
      custom: 'careAvailability';
    };

const COMPLETED_SHIFTS_LOCK_TAB_KEY = 'COMPLETED_SHIFTS_LOCK_TIMER';

const RENAMEABLE_CONFIG_KEYS: string[] = [
  SYSTEM_CONFIG_CATEGORY.CARE_EMPLOYMENT_TYPE,
  SYSTEM_CONFIG_CATEGORY.CARE_MILES,
  SYSTEM_CONFIG_CATEGORY.CARE_EMERGENCY_DISTANCE,
  SYSTEM_CONFIG_CATEGORY.CARE_TIME_RANGE,
  SYSTEM_CONFIG_CATEGORY.CARE_NOT_WILLING,
  SYSTEM_CONFIG_CATEGORY.CARE_NURSE_SKILL,
  SYSTEM_CONFIG_CATEGORY.CARE_OIS_LEVEL,
  SYSTEM_CONFIG_CATEGORY.CARE_LANGUAGE,
  SYSTEM_CONFIG_CATEGORY.CARE_SPECIALIZATION
];

const UPDATE_CARE_AVAILABILITY_TAB = 'UPDATE_CARE_AVAILABILITY';

const TAB_ENTRIES: Record<SettingTabKey, TabEntry> = {
  DSP_TYPE: { key: 'DSP_TYPE' },
  UPDATE_CARE_AVAILABILITY: {
    key: UPDATE_CARE_AVAILABILITY_TAB,
    custom: 'careAvailability'
  },
  CARE_PLAN_OPTION: { key: 'CARE_PLAN_OPTION', custom: 'carePlanOptions' },
  CARE_PLAN_CATEGORY: {
    key: 'CARE_PLAN_CATEGORY',
    custom: 'carePlanCategories'
  },
  CC_TYPE: { key: 'CC_TYPE' },
  CLIENT_STATUS: { key: 'CLIENT_STATUS' },
  DSP_STATUS: { key: 'DSP_STATUS' },
  SCHOOL: { key: 'SCHOOL' },
  INCIDENT_KEYWORD: { key: 'INCIDENT_KEYWORD' },
  NOTIFICATIONS: { key: 'NOTIFICATIONS', custom: 'notifications' },
  TAG: { key: 'TAG', custom: 'tags' },
  FORM_FOLDER: { key: 'FORM_FOLDER', custom: 'formFolders' },
  CLIENT_FILE_TYPES: { key: 'CLIENT_FILE_TYPES', custom: 'clientFileTypes' },
  REMINDERS: { key: 'REMINDERS', custom: 'reminders' },
  COMPLETED_SHIFTS_LOCK_TIMER: { key: COMPLETED_SHIFTS_LOCK_TAB_KEY },
  NOTIFICATION_EMAILS: {
    key: 'NOTIFICATION_EMAILS',
    custom: 'notificationEmails'
  },
  EXPIRATION_ALERTS: { key: 'EXPIRATION_ALERTS', custom: 'expirationAlerts' },
  CARE_PLAN_RENEWAL: { key: 'CARE_PLAN_RENEWAL', custom: 'carePlanRenewal' },
  EMERGENCY_PLAN: { key: 'EMERGENCY_PLAN', custom: 'emergencyPlans' },
  ORGANIZATION_RULES: {
    key: 'ORGANIZATION_RULES',
    custom: 'organizationRules'
  },
  DSP_VIEW_EDITOR: { key: 'DSP_VIEW_EDITOR', custom: 'dspViewEditor' },
  FAMILY_PORTAL: { key: 'FAMILY_PORTAL', custom: 'familyPortal' },
  HOURS_POOL: { key: 'HOURS_POOL', custom: 'hoursPools' }
};

const SYSTEM_CONFIG_TAB_ENTRIES: TabEntry[] = SETTING_GROUPS.flatMap((group) =>
  group.tabKeys.map((key) => TAB_ENTRIES[key])
);

type ResolvedTabEntry = TabEntry & {
  label: string;
  description: string;
  inputPlaceholder?: string;
};

const resolveActiveTab = (
  tabKey: string | null,
  availableTabs: ResolvedTabEntry[]
): string => {
  if (tabKey && RENAMEABLE_CONFIG_KEYS.includes(tabKey)) {
    return UPDATE_CARE_AVAILABILITY_TAB;
  }
  if (tabKey && availableTabs.some((tab) => tab.key === tabKey)) {
    return tabKey;
  }
  return availableTabs[0]?.key || SYSTEM_CONFIG_TAB_ENTRIES[0].key;
};

const ConfigListManager = () => {
  const { t } = useTranslation('systemSettings');
  const user = useAppSelector(currentUser);
  const isSuperAdmin = user.role?.slug === USER_ROLE.SUPERADMIN;
  const [searchParams, setSearchParams] = useSearchParams();
  const [settingQuery, setSettingQuery] = useState('');
  const groupMemoryRef = useRef<Partial<Record<SettingGroupKey, string>>>({});

  const systemConfigTabs = useMemo<ResolvedTabEntry[]>(
    () =>
      SYSTEM_CONFIG_TAB_ENTRIES.map((tab) => ({
        ...tab,
        label: t(`tabs.${tab.key}.label`),
        description: t(`tabs.${tab.key}.description`, { defaultValue: '' }),
        inputPlaceholder: t(`tabs.${tab.key}.inputPlaceholder`, {
          defaultValue: ''
        })
      })),
    [t]
  );

  const visibleTabs = useMemo(
    () =>
      systemConfigTabs.filter((entry) => {
        if (entry.key === 'NOTIFICATION_EMAILS') {
          return isSuperAdmin;
        }
        return true;
      }),
    [systemConfigTabs, isSuperAdmin]
  );

  const groups = useMemo(() => groupVisibleTabs(visibleTabs), [visibleTabs]);

  const [activeTab, setActiveTabState] = useState(() =>
    resolveActiveTab(searchParams.get('tab'), visibleTabs)
  );
  const activeConfig = systemConfigTabs.find(
    (entry) => entry.key === activeTab
  )!;
  const activeGroupKey =
    findGroupKey(groups, activeTab) ?? groups[0]?.key ?? 'people';
  const activeGroup = groups.find((group) => group.key === activeGroupKey);

  if (activeGroup) {
    groupMemoryRef.current[activeGroup.key] = activeTab;
  }

  const setActiveTab = useCallback(
    (tabKey: string) => {
      setActiveTabState(tabKey);
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set('tab', tabKey);
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const nameQuery = settingQuery.trim();
  const searchMatches = useMemo(
    () => (nameQuery ? filterSettingsByName(visibleTabs, nameQuery) : null),
    [visibleTabs, nameQuery]
  );
  const visibleChips = searchMatches ?? activeGroup?.tabs ?? [];

  const openSetting = (tabKey: string) => {
    setSettingQuery('');
    setActiveTab(tabKey);
  };

  const selectGroup = (groupKey: SettingGroupKey) => {
    setSettingQuery('');
    if (groupKey === activeGroupKey) return;
    const group = groups.find((entry) => entry.key === groupKey);
    if (!group) return;
    const nextKey = rememberedTabKey(
      group.tabs,
      groupMemoryRef.current[groupKey]
    );
    if (nextKey) setActiveTab(nextKey);
  };

  useEffect(() => {
    setActiveTabState(resolveActiveTab(searchParams.get('tab'), visibleTabs));
  }, [searchParams, visibleTabs]);

  return (
    <div className="border border-border p-4 sm:p-5 rounded-14px bg-card">
      <NotificationWhitelistReminderBanner />
      <h2 className="text-base font-semibold leading-5 text-foreground uppercase tracking-0.3px mt-4 mb-4">
        {t('title')}
      </h2>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label={t('groupsLabel')}
          className="flex flex-wrap border-b border-border"
        >
          {groups.map((group) => {
            const selected = group.key === activeGroupKey;
            return (
              <button
                key={group.key}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-label={`${t(`groups.${group.key}`)} ${group.tabs.length}`}
                onClick={() => selectGroup(group.key)}
                className={clsx(
                  'inline-flex cursor-pointer items-center gap-2 border-b-2 -mb-px px-3 py-2 text-sm font-medium transition-colors',
                  selected
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                )}
              >
                {t(`groups.${group.key}`)}
                <span
                  className={clsx(
                    'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold leading-none',
                    selected
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground'
                  )}
                >
                  {group.tabs.length}
                </span>
              </button>
            );
          })}
        </div>

        <input
          type="search"
          value={settingQuery}
          onChange={(event) => setSettingQuery(event.target.value)}
          placeholder={t('searchSettings')}
          aria-label={t('searchSettings')}
          className="h-9 w-full shrink-0 rounded-lg border border-border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none sm:w-56"
        />
      </div>

      {searchMatches && searchMatches.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">{t('searchEmpty')}</p>
      ) : (
        <div
          role="tablist"
          aria-label={
            searchMatches ? t('searchSettings') : t(`groups.${activeGroupKey}`)
          }
          className="mt-3 flex flex-wrap gap-2"
        >
          {visibleChips.map((tab) => {
            const selected = tab.key === activeTab;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => openSetting(tab.key)}
                className={clsx(
                  'cursor-pointer rounded-full border px-4 py-1.5 text-sm font-medium transition-colors',
                  selected
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-transparent text-foreground hover:border-primary/60'
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-5">
        <h3 className="text-lg font-semibold text-foreground">
          {activeConfig.label}
        </h3>
        <div className="mt-3">
          {'custom' in activeConfig && activeConfig.custom === 'tags' ? (
            <TagsTab
              key={activeConfig.key}
              description={activeConfig.description}
            />
          ) : 'custom' in activeConfig &&
            activeConfig.custom === 'notifications' ? (
            <NotificationsTab key={activeConfig.key} />
          ) : activeConfig.custom === 'formFolders' ? (
            <FormFoldersTab
              key={activeConfig.key}
              description={activeConfig.description}
            />
          ) : 'custom' in activeConfig &&
            activeConfig.custom === 'reminders' ? (
            <RemindersTab key={activeConfig.key} />
          ) : 'custom' in activeConfig &&
            activeConfig.custom === 'notificationEmails' ? (
            <NotificationEmailsTab
              key={activeConfig.key}
              description={activeConfig.description}
            />
          ) : 'custom' in activeConfig &&
            activeConfig.custom === 'expirationAlerts' ? (
            <ExpirationAlertsTab />
          ) : 'custom' in activeConfig &&
            activeConfig.custom === 'clientFileTypes' ? (
            <ClientFileTypesTab />
          ) : 'custom' in activeConfig &&
            activeConfig.custom === 'organizationRules' ? (
            <OrganizationRulesTab
              key={activeConfig.key}
              description={activeConfig.description}
            />
          ) : 'custom' in activeConfig &&
            activeConfig.custom === 'emergencyPlans' ? (
            <EmergencyPlansTab
              key={activeConfig.key}
              description={activeConfig.description}
            />
          ) : 'custom' in activeConfig &&
            activeConfig.custom === 'carePlanRenewal' ? (
            <CarePlanRenewalTab key={activeConfig.key} />
          ) : 'custom' in activeConfig &&
            activeConfig.custom === 'carePlanOptions' ? (
            <CarePlanOptionsTab
              key={activeConfig.key}
              description={activeConfig.description}
              inputPlaceholder={activeConfig.inputPlaceholder ?? ''}
            />
          ) : 'custom' in activeConfig &&
            activeConfig.custom === 'carePlanCategories' ? (
            <CarePlanCategoriesTab
              key={activeConfig.key}
              description={activeConfig.description}
            />
          ) : 'custom' in activeConfig &&
            activeConfig.custom === 'dspViewEditor' ? (
            <DspViewEditorTab key={activeConfig.key} />
          ) : 'custom' in activeConfig &&
            activeConfig.custom === 'familyPortal' ? (
            <FamilyPortalTab key={activeConfig.key} />
          ) : 'custom' in activeConfig &&
            activeConfig.custom === 'hoursPools' ? (
            <HoursPoolsTab
              key={activeConfig.key}
              description={activeConfig.description}
            />
          ) : 'custom' in activeConfig &&
            activeConfig.custom === 'careAvailability' ? (
            <CareAvailabilitySettingsTab key={activeConfig.key} />
          ) : activeTab === COMPLETED_SHIFTS_LOCK_TAB_KEY ? (
            <CompletedShiftsLockTimerTab />
          ) : (
            <ConfigListTab
              key={activeConfig.key}
              category={activeConfig.key}
              description={activeConfig.description}
              inputPlaceholder={activeConfig.inputPlaceholder ?? ''}
              allowRename={RENAMEABLE_CONFIG_KEYS.includes(activeConfig.key)}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default ConfigListManager;
