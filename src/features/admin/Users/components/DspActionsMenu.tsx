import { useEffect, useRef, useState } from 'react';

import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

export type DspActionsMenuHandlers = {
  onViewDetails?: () => void;
  onEdit?: () => void;
  onAssignClient?: () => void;
  onToggleStatus?: () => void;
  onAvailability?: () => void;
  onDelete?: () => void;
};

type MenuItem = {
  key: string;
  label: string;
  onClick: () => void;
  destructive?: boolean;
};

type Props = DspActionsMenuHandlers & {
  align?: 'left' | 'right';
  triggerClassName?: string;
};

const DspActionsMenu = ({
  onViewDetails,
  onEdit,
  onAssignClient,
  onToggleStatus,
  onAvailability,
  onDelete,
  align = 'right',
  triggerClassName
}: Props) => {
  const { t } = useTranslation('users');
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const items: MenuItem[] = [
    onViewDetails && {
      key: 'viewDetails',
      label: t('tooltips.viewDetails'),
      onClick: onViewDetails
    },
    onEdit && {
      key: 'edit',
      label: t('tooltips.edit'),
      onClick: onEdit
    },
    onAssignClient && {
      key: 'assignClient',
      label: t('tooltips.assignClient'),
      onClick: onAssignClient
    },
    onAvailability && {
      key: 'availability',
      label: t('tooltips.availability'),
      onClick: onAvailability
    },
    onToggleStatus && {
      key: 'toggleStatus',
      label: t('tooltips.toggleStatus'),
      onClick: onToggleStatus
    },
    onDelete && {
      key: 'delete',
      label: t('tooltips.delete'),
      onClick: onDelete,
      destructive: true
    }
  ].filter(Boolean) as MenuItem[];

  if (items.length === 0) return null;

  const run = (item: MenuItem) => {
    item.onClick();
    setOpen(false);
  };

  const triggerClass =
    triggerClassName ??
    'p-2! rounded-lg border border-blacklight text-muted-foreground bg-transparent hover:bg-primarybtn hover:text-white transition-all duration-300 ease-in-out';

  return (
    <div
      ref={rootRef}
      className="relative inline-flex"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <Button
        type="button"
        variant="none"
        aria-label={t('options.menu')}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className={triggerClass}
        icon={
          <Icon name="ellipsisVertical" className="icon-wrapper w-18px h-18px" />
        }
      />

      {open ? (
        <div
          role="menu"
          className={clsx(
            'absolute z-30 mt-1 min-w-[200px] rounded-xl border border-border bg-card p-1.5 shadow-lg',
            align === 'right' ? 'right-0' : 'left-0',
            'top-full'
          )}
        >
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              role="menuitem"
              className={clsx(
                'flex w-full items-center rounded-lg px-2.5 py-2 text-left text-sm transition-colors',
                item.destructive
                  ? 'text-red-600 hover:bg-red-500/10 dark:text-red-400'
                  : 'text-foreground hover:bg-muted/60'
              )}
              onClick={() => run(item)}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
};

export default DspActionsMenu;
