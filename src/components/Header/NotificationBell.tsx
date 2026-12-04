import { useCallback, useRef, useState } from 'react';

import NotificationPopover from '@features/shared/Notification/NotificationPopover';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

type NotificationBellProps = {
  hasUnread: boolean;
  iconClassName?: string;
};

const NotificationBell = ({
  hasUnread,
  iconClassName
}: NotificationBellProps) => {
  const { t } = useTranslation('notifications');
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const handleClose = useCallback(() => {
    setIsOpen(false);
  }, []);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={t('title')}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        className="relative shrink-0 cursor-pointer border-0 bg-transparent p-0"
        onClick={() => setIsOpen((open) => !open)}
      >
        <Icon
          name="bellDot"
          strokeWidth="2"
          className={clsx(
            'icon-wrapper stroke-grey500 dark:stroke-[#ffffff]',
            iconClassName
          )}
        />
        {hasUnread && !isOpen ? (
          <span className="absolute top-[1px] right-[2px] block size-2 rounded-full bg-destructive sm:size-[9px]" />
        ) : null}
      </button>
      <NotificationPopover
        open={isOpen}
        onClose={handleClose}
        anchorRef={triggerRef}
      />
    </>
  );
};

export default NotificationBell;
