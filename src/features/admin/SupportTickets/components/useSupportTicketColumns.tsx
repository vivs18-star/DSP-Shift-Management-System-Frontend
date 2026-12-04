import { useMemo } from 'react';

import {
  formatDate,
  formatDateTime12Hour,
  formatTime12Hour
} from '@helper/dateUtils';
import Button from '@lib/Common/Button';
import { Icon } from '@lib/Common/Icon';
import { ColumnDef } from '@tanstack/react-table';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

import {
  CATEGORY_LABELS,
  isAccountDeletionTicket,
  TEAM_LABELS,
  toDisplaySubject
} from '../utils/display';
import {
  SUPPORT_TICKET_COLUMN_CLASSES,
  supportTicketAccent,
  supportTicketEmptyPillClass,
  supportTicketIconButtonClass,
  supportTicketTextMuted
} from '../utils/ui';

import {
  SupportTicketAccountDeletionBadge,
  SupportTicketPriorityBadge,
  SupportTicketStatusBadge
} from './SupportTicketBadge';
import { SupportTicketUserChip } from './SupportTicketUserChip';

import type { SupportTicketListItem } from '@api/types/supportTickets.dto';

type UseSupportTicketColumnsOptions = {
  onViewTicket: (ticket: SupportTicketListItem) => void;
  onAssignTicket?: (ticket: SupportTicketListItem) => void;
  canAssign?: boolean;
};

export const useSupportTicketColumns = ({
  onViewTicket,
  onAssignTicket,
  canAssign = false
}: UseSupportTicketColumnsOptions): ColumnDef<SupportTicketListItem>[] => {
  const { t } = useTranslation('supportTickets');

  return useMemo(
    () => [
      {
        accessorKey: 'ticketNumber',
        header: t('columns.ticketId'),
        cell: ({ row }) => (
          <button
            type="button"
            onClick={() => onViewTicket(row.original)}
            className={clsx('tabular-nums', supportTicketAccent)}
          >
            {row.original.ticketNumber}
          </button>
        )
      },
      {
        accessorKey: 'subject',
        header: t('columns.subject'),
        meta: { cellClassName: SUPPORT_TICKET_COLUMN_CLASSES.subject },
        cell: ({ row }) => (
          <div className="flex flex-col items-start gap-1">
            <button
              type="button"
              onClick={() => onViewTicket(row.original)}
              className="line-clamp-2 max-w-[280px] cursor-pointer break-words text-left font-medium text-foreground transition-colors hover:text-dsp-cta dark:hover:text-dsp-link"
            >
              {toDisplaySubject(row.original.subject)}
            </button>
            {isAccountDeletionTicket(row.original) ? (
              <SupportTicketAccountDeletionBadge />
            ) : null}
          </div>
        )
      },
      {
        accessorKey: 'status',
        header: t('columns.status'),
        cell: ({ row }) => (
          <SupportTicketStatusBadge status={row.original.status} />
        )
      },
      {
        accessorKey: 'priority',
        header: t('columns.priority'),
        cell: ({ row }) => (
          <SupportTicketPriorityBadge priority={row.original.priority} />
        )
      },
      {
        accessorKey: 'issueCategory',
        header: t('columns.category'),
        meta: { cellClassName: SUPPORT_TICKET_COLUMN_CLASSES.wrapText },
        cell: ({ row }) =>
          row.original.issueCategory
            ? t(`categories.${row.original.issueCategory}`, {
                defaultValue: CATEGORY_LABELS[row.original.issueCategory]
              })
            : '—'
      },
      {
        accessorKey: 'routedTeam',
        header: t('columns.team'),
        meta: { cellClassName: SUPPORT_TICKET_COLUMN_CLASSES.wrapText },
        cell: ({ row }) =>
          row.original.routedTeam
            ? t(`teams.${row.original.routedTeam}`, {
                defaultValue: TEAM_LABELS[row.original.routedTeam]
              })
            : '—'
      },
      {
        id: 'requester',
        header: t('columns.requester'),
        cell: ({ row }) => (
          <SupportTicketUserChip
            name={row.original.requester?.name}
            title={row.original.requester?.name ?? undefined}
            className={SUPPORT_TICKET_COLUMN_CLASSES.userChip}
          />
        )
      },
      {
        id: 'assignedTo',
        header: t('columns.assignee'),
        cell: ({ row }) => {
          const ticket = row.original;
          const assigneeName = ticket.assignedTo?.name;
          const assigneeEmail = ticket.assignedTo?.email;
          const content = assigneeName ? (
            <SupportTicketUserChip
              name={assigneeName}
              title={assigneeEmail ? undefined : assigneeName}
              className={SUPPORT_TICKET_COLUMN_CLASSES.userChip}
            />
          ) : (
            <span className={supportTicketEmptyPillClass}>
              {t('queue.unassigned')}
            </span>
          );

          if (!canAssign || !onAssignTicket) {
            return assigneeEmail ? (
              <span title={assigneeEmail}>{content}</span>
            ) : (
              content
            );
          }

          return (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onAssignTicket(ticket);
              }}
              title={assigneeEmail ?? t('queue.assignFromList')}
              className="group inline-flex max-w-full cursor-pointer items-center gap-1 rounded-lg text-left transition-colors hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              {content}
              <Icon
                name="adduser"
                className="icon-wrapper h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 dark:text-foreground/60"
              />
            </button>
          );
        }
      },
      {
        accessorKey: 'createdAt',
        header: t('columns.created'),
        cell: ({ getValue }) => {
          const value = getValue() as string;
          // Date over time keeps the column narrow enough for Actions to fit.
          return (
            <span
              className={clsx(
                'flex flex-col whitespace-nowrap leading-tight',
                supportTicketTextMuted
              )}
              title={formatDateTime12Hour(value)}
            >
              <span>{formatDate(value)}</span>
              <span className="text-xs">{formatTime12Hour(value)}</span>
            </span>
          );
        }
      },
      {
        id: 'actions',
        header: t('columns.actions'),
        cell: ({ row }) => (
          <Button
            variant="none"
            onClick={() => onViewTicket(row.original)}
            className={supportTicketIconButtonClass}
            tooltip={t('queue.view')}
            icon={<Icon name="eyeview" className="icon-wrapper h-4 w-4" />}
          >
            <span className="sr-only">{t('queue.view')}</span>
          </Button>
        )
      }
    ],
    [canAssign, onAssignTicket, onViewTicket, t]
  );
};
