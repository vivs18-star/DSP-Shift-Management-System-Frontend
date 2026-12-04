import { NOTIFICATION_EVENTS } from '@constant/index';

export type NotificationEventGroupId =
  | (typeof NOTIFICATION_EVENTS)[keyof typeof NOTIFICATION_EVENTS]
  | string;

/** Stable List-view bucket order (mirrors backend NotificatinEvent order). */
export const NOTIFICATION_EVENT_GROUP_ORDER: NotificationEventGroupId[] = [
  NOTIFICATION_EVENTS.ACTION_CENTER_UPDATE,
  NOTIFICATION_EVENTS.SHIFT_TIME_OVERLAP,
  NOTIFICATION_EVENTS.TWO_TO_ONE_DISCREPANCY,
  NOTIFICATION_EVENTS.TWO_TO_ONE_CONFIRM_REQUEST,
  NOTIFICATION_EVENTS.TWO_TO_ONE_STILL_CLOCKED_IN,
  NOTIFICATION_EVENTS.SHIFT_IS_RUNNING,
  NOTIFICATION_EVENTS.LONG_SHIFT_CLOCK_OUT,
  NOTIFICATION_EVENTS.CLOCK_OUT_REMINDER,
  NOTIFICATION_EVENTS.REMAINING_HOURS_ALERT,
  NOTIFICATION_EVENTS.SHIFT_HANDOFF_AVAILABLE,
  NOTIFICATION_EVENTS.CLIENT_ASSIGNED,
  NOTIFICATION_EVENTS.FORM_ASSIGNED,
  NOTIFICATION_EVENTS.CARE_PLAN_VERSION_UPDATED,
  NOTIFICATION_EVENTS.CLIENT_CARE_CHANGE_ACK_REQUIRED,
  NOTIFICATION_EVENTS.CARE_PLAN_RENEWAL_DUE,
  NOTIFICATION_EVENTS.TASK_LIFECYCLE,
  NOTIFICATION_EVENTS.WORKFLOW_NOTIFICATION,
  NOTIFICATION_EVENTS.SUPPORT_TICKET_UPDATE,
  NOTIFICATION_EVENTS.CLIENT_CHECKLIST_READY,
  // Legacy frontend-only / historical values
  NOTIFICATION_EVENTS.GEOFENCE_ALERT,
  NOTIFICATION_EVENTS.SHIFT_RUNNING_REMINDER
];

export type NotificationEventGroupSummary = {
  id: NotificationEventGroupId;
  total: number;
  unread: number;
  mostRecentAt: string | null;
};

export function normalizeNotificationEventGroupId(
  event: string | null | undefined
): NotificationEventGroupId | null {
  if (!event) return null;
  if (event === NOTIFICATION_EVENTS.SHIFT_RUNNING_REMINDER) {
    return NOTIFICATION_EVENTS.SHIFT_IS_RUNNING;
  }
  return event;
}

export function buildNotificationEventGroupSummaries(
  rows: Array<{
    event?: string | null;
    status?: string | null;
    createdAt?: string | null;
  }>
): NotificationEventGroupSummary[] {
  const byEvent = new Map<
    string,
    { total: number; unread: number; mostRecentAt: string | null }
  >();

  for (const row of rows) {
    const eventKey = normalizeNotificationEventGroupId(row.event);
    if (!eventKey) continue;

    const existing = byEvent.get(eventKey) ?? {
      total: 0,
      unread: 0,
      mostRecentAt: null as string | null
    };
    existing.total += 1;
    if (row.status === 'UNREAD') existing.unread += 1;

    const createdAt = row.createdAt ?? null;
    if (createdAt) {
      const ms = new Date(createdAt).getTime();
      const prevMs = existing.mostRecentAt
        ? new Date(existing.mostRecentAt).getTime()
        : -1;
      if (!Number.isNaN(ms) && ms > prevMs) {
        existing.mostRecentAt = createdAt;
      }
    }

    byEvent.set(eventKey, existing);
  }

  const ordered = NOTIFICATION_EVENT_GROUP_ORDER.map((id) => {
    const stats = byEvent.get(id) ?? {
      total: 0,
      unread: 0,
      mostRecentAt: null
    };
    byEvent.delete(id);
    return { id, ...stats };
  });

  const extras = [...byEvent.entries()].map(([id, stats]) => ({
    id,
    ...stats
  }));

  return [...ordered, ...extras];
}
