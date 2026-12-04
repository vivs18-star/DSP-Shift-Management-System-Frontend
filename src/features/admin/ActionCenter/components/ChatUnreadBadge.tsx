import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

type ChatUnreadBadgeProps = {
  count: number;
  className?: string;
  compact?: boolean;
};

const ChatUnreadBadge = ({
  count,
  className,
  compact = false
}: ChatUnreadBadgeProps) => {
  const { t } = useTranslation('actionCenter');

  if (count <= 0) return null;

  const label = count > 99 ? '99+' : String(count);

  return (
    <span
      className={clsx(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-dsp-cta font-semibold text-on-brand',
        compact
          ? 'h-2 min-w-2 p-0'
          : 'min-h-5 min-w-5 px-1.5 text-[10px] leading-none',
        className
      )}
      aria-label={t('chat.unreadConversationsAria', { count })}
    >
      {compact ? null : label}
    </span>
  );
};

export default ChatUnreadBadge;
