import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  SUPPORT_TICKET_STATUS,
  TEAM_LABELS
} from './display';

import type { SupportTicketEvent } from '@api/types/supportTickets.dto';
import type { TFunction } from 'i18next';

const STATUS_VALUES = new Set(Object.keys(STATUS_LABELS));
const PRIORITY_VALUES = new Set(Object.keys(PRIORITY_LABELS));
const TEAM_VALUES = new Set(Object.keys(TEAM_LABELS));

const translateStatus = (value: unknown, t: TFunction<'supportTickets'>) => {
  const key = String(value ?? '');
  return t(`statuses.${key}`, {
    defaultValue: STATUS_LABELS[key as keyof typeof STATUS_LABELS] ?? key
  });
};

const translatePriority = (value: unknown, t: TFunction<'supportTickets'>) => {
  const key = String(value ?? '');
  return t(`priorities.${key}`, {
    defaultValue: PRIORITY_LABELS[key as keyof typeof PRIORITY_LABELS] ?? key
  });
};

const translateTeam = (value: unknown, t: TFunction<'supportTickets'>) => {
  const key = String(value ?? '');
  return t(`teams.${key}`, {
    defaultValue: TEAM_LABELS[key as keyof typeof TEAM_LABELS] ?? key
  });
};

export const formatSupportTicketEventMessage = (
  event: SupportTicketEvent,
  t: TFunction<'supportTickets'>,
  ticketNumber?: string
): string => {
  const metadata = event.metadata ?? {};
  const from = metadata.from;
  const to = metadata.to;

  switch (event.eventType) {
    case 'CREATED':
      return t('events.created', {
        ticketNumber:
          ticketNumber ??
          (typeof metadata.ticketNumber === 'string'
            ? metadata.ticketNumber
            : (event.message.match(/Ticket\s+(\S+)\s+created/i)?.[1] ?? '—'))
      });
    case 'ROUTED': {
      const team = translateTeam(metadata.routedTeam, t);
      if (metadata.from != null) {
        return t('events.reRouted', { team });
      }
      return t('events.routed', { team });
    }
    case SUPPORT_TICKET_STATUS.RESOLVED:
      return typeof metadata.conclusion === 'string' &&
        metadata.conclusion.trim()
        ? t('events.resolvedWithConclusion', {
            conclusion: metadata.conclusion.trim()
          })
        : t('events.resolved');
    case SUPPORT_TICKET_STATUS.CLOSED:
      return typeof metadata.conclusion === 'string' &&
        metadata.conclusion.trim()
        ? t('events.closedWithConclusion', {
            conclusion: metadata.conclusion.trim()
          })
        : t('events.closed');
    case SUPPORT_TICKET_STATUS.REOPENED:
      return t('events.reopened');
    case 'ASSIGNED':
      return to == null ? t('events.unassigned') : t('events.assigned');
    case 'REASSIGNED':
      return to == null ? t('events.unassigned') : t('events.reassigned');
    case 'INTERNAL_NOTE_ADDED':
      return t('events.internalNoteAdded');
    case 'ATTACHMENT_REMOVED':
      return t('events.attachmentRemoved', {
        filename:
          typeof metadata.originalFilename === 'string' &&
          metadata.originalFilename.trim()
            ? metadata.originalFilename
            : t('events.attachmentRemovedFallback')
      });
    case 'REPLY_ADDED': {
      const fileIds = metadata.fileIds;
      if (Array.isArray(fileIds) && fileIds.length > 0) {
        return t('events.attachmentsAdded', { count: fileIds.length });
      }
      return t('events.replyAdded');
    }
    case 'STATUS_CHANGED': {
      if (STATUS_VALUES.has(String(from)) || STATUS_VALUES.has(String(to))) {
        return t('events.statusChanged', {
          from: translateStatus(from, t),
          to: translateStatus(to, t)
        });
      }
      if (
        PRIORITY_VALUES.has(String(from)) ||
        PRIORITY_VALUES.has(String(to))
      ) {
        return t('events.priorityChanged', {
          from: translatePriority(from, t),
          to: translatePriority(to, t)
        });
      }
      if (TEAM_VALUES.has(String(to))) {
        return t('events.reRouted', {
          team: translateTeam(to, t)
        });
      }
      break;
    }
    default:
      break;
  }

  return event.message;
};

export const formatSupportTicketEventActorLabel = (
  event: SupportTicketEvent,
  t: TFunction<'supportTickets'>
): string => {
  const name = event.actor?.name?.trim();
  if (name) {
    return t('detail.activityPerformedBy', { name });
  }
  return t('detail.activitySystemActor');
};
