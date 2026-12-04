import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

export type ChatInboxFilter = 'active' | 'archived';

type ChatInboxFilterTabsProps = {
  value: ChatInboxFilter;
  onChange: (value: ChatInboxFilter) => void;
};

const ChatInboxFilterTabs = ({ value, onChange }: ChatInboxFilterTabsProps) => {
  const { t } = useTranslation('actionCenter');

  const tabs = [
    { id: 'active' as const, label: t('chat.inboxActive') },
    { id: 'archived' as const, label: t('chat.inboxArchived') }
  ] as const;

  return (
    <div className="flex gap-1 rounded-lg border border-border bg-muted/40 p-1">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => onChange(tab.id)}
          className={clsx(
            'flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
            value === tab.id
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
};

export default ChatInboxFilterTabs;
