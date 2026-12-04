import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

import {
  ACCOUNT_DELETION_BADGE_STYLES,
  PRIORITY_DOT_STYLES,
  PRIORITY_LABELS,
  PRIORITY_STYLES,
  SOURCE_LABELS,
  STATUS_DOT_STYLES,
  STATUS_LABELS,
  STATUS_STYLES,
  SUPPORT_TICKET_BADGE_BASE
} from '../utils/display';

import type {
  SupportTicketPriority,
  SupportTicketStatus
} from '@api/types/supportTickets.dto';

type BadgeProps = {
  className?: string;
};

export const SupportTicketStatusBadge = ({
  status,
  className
}: BadgeProps & { status: SupportTicketStatus }) => {
  const { t } = useTranslation('supportTickets');

  return (
    <span
      className={clsx(
        SUPPORT_TICKET_BADGE_BASE,
        STATUS_STYLES[status],
        className
      )}
    >
      <span
        aria-hidden
        className={clsx(
          'h-1.5 w-1.5 shrink-0 rounded-full',
          STATUS_DOT_STYLES[status]
        )}
      />
      {t(`statuses.${status}`, { defaultValue: STATUS_LABELS[status] })}
    </span>
  );
};

export const SupportTicketPriorityBadge = ({
  priority,
  className
}: BadgeProps & { priority: SupportTicketPriority }) => {
  const { t } = useTranslation('supportTickets');

  return (
    <span
      className={clsx(
        SUPPORT_TICKET_BADGE_BASE,
        PRIORITY_STYLES[priority],
        className
      )}
    >
      <span
        aria-hidden
        className={clsx(
          'h-1.5 w-1.5 shrink-0 rounded-full',
          PRIORITY_DOT_STYLES[priority]
        )}
      />
      {t(`priorities.${priority}`, { defaultValue: PRIORITY_LABELS[priority] })}
    </span>
  );
};

/** "Account deletion" label for tickets created from Profile Settings → Delete Account. */
export const SupportTicketAccountDeletionBadge = ({
  className
}: BadgeProps) => {
  const { t } = useTranslation('supportTickets');

  return (
    <span
      className={clsx(
        SUPPORT_TICKET_BADGE_BASE,
        ACCOUNT_DELETION_BADGE_STYLES,
        className
      )}
    >
      <span
        aria-hidden
        className="h-1.5 w-1.5 shrink-0 rounded-full bg-destructive"
      />
      {t('sources.ACCOUNT_DELETION', {
        defaultValue: SOURCE_LABELS.ACCOUNT_DELETION
      })}
    </span>
  );
};
