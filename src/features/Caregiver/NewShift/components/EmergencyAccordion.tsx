import type { ReactNode } from 'react';

import Icon from '@lib/Common/Icon';
import clsx from 'clsx';

export type EmergencyAccordionItem = {
  id: string;
  title: ReactNode;
  subtitle?: ReactNode;
  badge?: ReactNode;
  children: ReactNode;
};

type EmergencyAccordionProps = {
  items: EmergencyAccordionItem[];
  expandedId: string | null;
  onExpandedChange: (id: string | null) => void;
  /** Allow closing the only open panel (default: false). */
  allowCollapseAll?: boolean;
  className?: string;
};

const EmergencyAccordion = ({
  items,
  expandedId,
  onExpandedChange,
  allowCollapseAll = false,
  className
}: EmergencyAccordionProps) => {
  const toggle = (id: string) => {
    if (expandedId === id) {
      onExpandedChange(allowCollapseAll ? null : id);
      return;
    }
    onExpandedChange(id);
  };

  return (
    <div className={clsx('flex flex-col gap-2', className)}>
      {items.map((item) => {
        const isOpen = expandedId === item.id;
        return (
          <div
            key={item.id}
            className="overflow-hidden rounded-2xl border border-sky-200/90 bg-white shadow-sm dark:border-border dark:bg-card"
          >
            <button
              type="button"
              onClick={() => toggle(item.id)}
              className="flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-sky-50/80 dark:hover:bg-muted/40"
              aria-expanded={isOpen}
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 dark:bg-sky-950/40">
                <Icon
                  name="doc"
                  className="icon-wrapper h-5 w-5 text-sky-700 dark:text-sky-300"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-semibold leading-snug text-sky-950 dark:text-foreground">
                    {item.title}
                  </span>
                  {item.badge}
                </div>
                {item.subtitle ? (
                  <p className="mt-0.5 text-sm text-sky-800/85 dark:text-muted-foreground">
                    {item.subtitle}
                  </p>
                ) : null}
              </div>
              <Icon
                name="chevronDown"
                className={clsx(
                  'icon-wrapper mt-1 h-5 w-5 shrink-0 text-sky-700 transition-transform dark:text-sky-300',
                  isOpen && 'rotate-180'
                )}
              />
            </button>
            {isOpen ? (
              <div className="border-t border-sky-100 px-4 py-4 dark:border-border">
                {item.children}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};

export default EmergencyAccordion;
