import clsx from 'clsx';

export type UnderlineTab = {
  id: string;
  label: string;
  count?: number;
};

type UnderlineTabsProps = {
  tabs: UnderlineTab[];
  activeId: string;
  onChange: (id: string) => void;
  className?: string;
};

const UnderlineTabs = ({
  tabs,
  activeId,
  onChange,
  className
}: UnderlineTabsProps) => (
  <div className={clsx('flex items-center gap-0', className)}>
    {tabs.map((tab) => {
      const isActive = tab.id === activeId;
      return (
        <div
          key={tab.id}
          onClick={() => onChange(tab.id)}
          className={clsx(
            'relative cursor-pointer transition-colors px-[16px] pb-[10px]'
          )}
        >
          <span
            className={`inline-flex items-center gap-1.5 text-[12px] text-foreground dark:text-[#ffffff] ${isActive ? 'font-semibold' : ''}`}
          >
            {tab.label}
            {tab.count != null && tab.count > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-dsp-cta px-1 text-[10px] text-on-brand">
                {tab.count}
              </span>
            )}
          </span>
          {isActive && (
            <span className="absolute bottom-0 left-0 right-0 w-full h-[2px] rounded-[20px] bg-surface dark:bg-dsp-hub-accent-surface" />
          )}
        </div>
      );
    })}
  </div>
);

export default UnderlineTabs;
