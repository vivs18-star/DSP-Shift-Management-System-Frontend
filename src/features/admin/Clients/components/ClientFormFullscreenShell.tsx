import { ReactNode } from 'react';

import Icon from '@lib/Common/Icon';
import clsx from 'clsx';

import { CLIENT_FORM_PORTAL_ROOT_ID } from '../clientFormTabs.constants';

import ClientFormTabBar, { type ClientFormTabItem } from './ClientFormTabBar';

export { CLIENT_FORM_PORTAL_ROOT_ID };

type ClientFormFullscreenShellProps = {
  title: string;
  onClose: () => void;
  isOpen: boolean;
  primaryTabs?: ClientFormTabItem[];
  activePrimaryTab?: string;
  onPrimaryTabChange?: (id: string) => void;
  nestedTabs?: ClientFormTabItem[];
  activeNestedTab?: string;
  onNestedTabChange?: (id: string) => void;
  headerActions?: ReactNode;
  footer: ReactNode;
  footerClassName?: string;
  children: ReactNode;
  contentClassName?: string;
  portalRootId?: string;
  backAriaLabel?: string;
  closeAriaLabel?: string;
  showCloseButton?: boolean;
};

const ClientFormFullscreenShell = ({
  title,
  onClose,
  isOpen,
  primaryTabs,
  activePrimaryTab,
  onPrimaryTabChange,
  nestedTabs,
  activeNestedTab,
  onNestedTabChange,
  headerActions,
  footer,
  footerClassName,
  children,
  contentClassName,
  portalRootId = CLIENT_FORM_PORTAL_ROOT_ID,
  backAriaLabel = 'Back to client list',
  closeAriaLabel = 'Close',
  showCloseButton = true
}: ClientFormFullscreenShellProps) => {
  if (!isOpen) return null;

  const showPrimaryTabs = (primaryTabs?.length ?? 0) > 0;
  const showNested =
    nestedTabs && nestedTabs.length > 0 && activeNestedTab && onNestedTabChange;

  return (
    <div
      className="flex h-full min-h-0 flex-1 flex-col w-full"
      id={portalRootId}
    >
      <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden rounded-lg rounded-b-none border border-border border-b-0 bg-card shadow-sm">
        <div className="shrink-0 flex items-center gap-3 border-b border-border px-4 py-3 sm:px-5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label={backAriaLabel}
            >
              <Icon name="backarrow" className="icon-wrapper size-4" />
            </button>
            <h1 className="truncate text-base font-semibold text-foreground sm:text-lg">
              {title}
            </h1>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {headerActions}
            {showCloseButton ? (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                aria-label={closeAriaLabel}
              >
                <Icon name="x" className="icon-wrapper size-4" />
              </button>
            ) : null}
          </div>
        </div>

        {showPrimaryTabs && activePrimaryTab && onPrimaryTabChange ? (
          <ClientFormTabBar
            tabs={primaryTabs!}
            activeId={activePrimaryTab}
            onChange={onPrimaryTabChange}
            variant="primary"
          />
        ) : null}

        {showNested ? (
          <ClientFormTabBar
            tabs={nestedTabs}
            activeId={activeNestedTab}
            onChange={onNestedTabChange}
            variant="pills"
          />
        ) : null}

        <div
          className={clsx(
            'flex-1 min-h-0 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6',
            contentClassName
          )}
        >
          {children}
        </div>

        <div
          className={clsx(
            'shrink-0 border-t border-border bg-card px-4 py-3.5 shadow-[0_-4px_16px_rgba(0,0,0,0.05)] sm:px-5 sm:py-4',
            footerClassName
          )}
          aria-label="Form actions"
        >
          {footer}
        </div>
      </div>
    </div>
  );
};

export default ClientFormFullscreenShell;
