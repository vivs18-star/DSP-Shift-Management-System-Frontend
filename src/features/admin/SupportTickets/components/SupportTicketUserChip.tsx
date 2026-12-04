import { clsx } from 'clsx';

import {
  supportTicketAvatarClass,
  supportTicketAvatarInheritClass,
  supportTicketText
} from '../utils/ui';

export const getInitials = (name?: string | null): string => {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 2);

  if (parts.length === 0) return '?';
  return parts.map((part) => part.charAt(0)).join('');
};

type SupportTicketAvatarProps = {
  name?: string | null;
  className?: string;
  /** `inherit` derives colors from the parent row, for highlighted backgrounds. */
  variant?: 'accent' | 'inherit';
};

export const SupportTicketAvatar = ({
  name,
  className,
  variant = 'accent'
}: SupportTicketAvatarProps) => (
  <span
    aria-hidden
    className={clsx(
      variant === 'inherit'
        ? supportTicketAvatarInheritClass
        : supportTicketAvatarClass,
      'h-6 w-6',
      className
    )}
  >
    {getInitials(name)}
  </span>
);

type SupportTicketUserChipProps = SupportTicketAvatarProps & {
  fallback?: string;
  /** Native tooltip, so a truncated name can still be read in full. */
  title?: string;
};

export const SupportTicketUserChip = ({
  name,
  fallback = '—',
  className,
  title
}: SupportTicketUserChipProps) => {
  if (!name?.trim()) {
    return <span className="text-muted-foreground">{fallback}</span>;
  }

  return (
    <span
      className={clsx('flex min-w-0 items-center gap-2', className)}
      title={title}
    >
      <SupportTicketAvatar name={name} />
      <span className={clsx('min-w-0 truncate', supportTicketText)}>
        {name}
      </span>
    </span>
  );
};
