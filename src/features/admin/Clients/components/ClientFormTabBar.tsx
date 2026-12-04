import Button from '@lib/Common/Button';
import clsx from 'clsx';

export type ClientFormTabItem = {
  id: string;
  label: string;
};

type ClientFormTabBarProps = {
  tabs: ClientFormTabItem[];
  activeId: string;
  onChange: (id: string) => void;
  variant?: 'primary' | 'pills';
  className?: string;
};

const ClientFormTabBar = ({
  tabs,
  activeId,
  onChange,
  variant = 'primary',
  className
}: ClientFormTabBarProps) => {
  if (variant === 'pills') {
    return (
      <div className={clsx('shrink-0 px-4 pb-3 pt-1 sm:px-5', className)}>
        <div className="inline-flex flex-wrap gap-1 rounded-lg border border-border bg-muted/30 p-1">
          {tabs.map((tab) => {
            const isActive = tab.id === activeId;
            return (
              <Button
                key={tab.id}
                type="button"
                variant="none"
                onClick={() => onChange(tab.id)}
                className={clsx(
                  'rounded-md! px-3! py-1.5! text-xs! sm:text-sm! font-medium! transition-colors',
                  isActive
                    ? 'bg-primary/15 text-primary shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {tab.label}
              </Button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className={clsx('shrink-0 border-b border-border bg-card', className)}>
      <div className="flex flex-wrap gap-x-1 px-4 sm:px-5">
        {tabs.map((tab) => {
          const isActive = tab.id === activeId;
          return (
            <Button
              key={tab.id}
              type="button"
              variant="none"
              onClick={() => onChange(tab.id)}
              className={clsx(
                'rounded-none! border-b-2 -mb-px px-3! py-3! text-sm! font-medium! transition-colors sm:px-4!',
                isActive
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              {tab.label}
            </Button>
          );
        })}
      </div>
    </div>
  );
};

export default ClientFormTabBar;
