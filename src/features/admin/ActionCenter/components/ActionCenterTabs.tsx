import clsx from 'clsx';

import { actionCenterTokens } from '../utils/actionCenterTokens';

export type ActionCenterTabId = 'all' | 'alert' | 'task' | 'message';

export interface ActionCenterTab {
  id: ActionCenterTabId;
  label: string;
  count?: number;
  badgeClass?: string;
}

interface ActionCenterTabsProps {
  tabs: ActionCenterTab[];
  activeTab: ActionCenterTabId;
  onTabChange: (tab: ActionCenterTabId) => void;
}

const ActionCenterTabs = ({
  tabs,
  activeTab,
  onTabChange
}: ActionCenterTabsProps) => (
  <div className={actionCenterTokens.tabsContainer}>
    {tabs.map((tab) => {
      const isActive = activeTab === tab.id;
      return (
        <button
          key={tab.id}
          type="button"
          onClick={() => onTabChange(tab.id)}
          className={clsx(
            actionCenterTokens.tabButton,
            isActive ? 'font-semibold' : ''
          )}
        >
          <span className="inline-flex items-center gap-1.5">
            {tab.label}
            {typeof tab.count === 'number' && tab.count > 0 ? (
              <span
                className={clsx(
                  actionCenterTokens.tabBadge,
                  tab.badgeClass ?? actionCenterTokens.tabBadgeDefault
                )}
              >
                {String(tab.count).padStart(2, '0')}
              </span>
            ) : null}
          </span>
          {isActive ? (
            <span className={actionCenterTokens.tabActiveUnderline} />
          ) : (
            <span className="absolute bottom-0 left-0 h-px w-full bg-transparent" />
          )}
        </button>
      );
    })}
  </div>
);

export default ActionCenterTabs;
