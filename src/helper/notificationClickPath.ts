import { isFamilyPortalRole, USER_ROLE } from '@api/types/user.dto';
import { NOTIFICATION_EVENTS } from '@constant/index';
import {
  getActionCenterItemPath,
  getActionCenterPath
} from '@features/admin/ActionCenter/utils/paths';
import { extractActionItemIdFromNotification } from '@helper/actionCenterNotificationDeepLink';
import { extractBlackoutExceptionIdFromNotification } from '@helper/blackoutExceptionNotificationDeepLink';
import {
  clientChecklistJobPath,
  extractClientChecklistJobFromNotification
} from '@helper/clientChecklistJobDeepLink';
import { extractFormTemplateIdFromNotification } from '@helper/formNotificationDeepLink';
import { extractSupportTicketIdFromNotification } from '@helper/supportTicketNotificationDeepLink';

type NotificationClickTarget = {
  event?: string;
  message?: string | null;
  channel?: string | null;
};

const SHIFT_EVENTS = new Set<string>([
  NOTIFICATION_EVENTS.GEOFENCE_ALERT,
  NOTIFICATION_EVENTS.SHIFT_RUNNING_REMINDER,
  NOTIFICATION_EVENTS.SHIFT_IS_RUNNING,
  NOTIFICATION_EVENTS.REMAINING_HOURS_ALERT,
  NOTIFICATION_EVENTS.LONG_SHIFT_CLOCK_OUT,
  NOTIFICATION_EVENTS.CLOCK_OUT_REMINDER,
  NOTIFICATION_EVENTS.SHIFT_HANDOFF_AVAILABLE,
  NOTIFICATION_EVENTS.TWO_TO_ONE_CONFIRM_REQUEST,
  NOTIFICATION_EVENTS.TWO_TO_ONE_STILL_CLOCKED_IN
]);

/**
 * Resolve the useful destination for every known notification type. Embedded
 * entity links take priority so a notification opens its exact popup/detail.
 */
export function getNotificationClickPath(
  notification: NotificationClickTarget,
  options: {
    role?: string | null;
    canViewSupportTickets?: boolean;
  }
): string | null {
  const role = options.role ?? null;
  const isDsp = role === USER_ROLE.DSP;
  const isFamily = isFamilyPortalRole(role);

  const actionItemId = extractActionItemIdFromNotification(notification);
  if (actionItemId) {
    return getActionCenterItemPath(actionItemId, role);
  }

  const ticketId = extractSupportTicketIdFromNotification(notification);
  if (ticketId && options.canViewSupportTickets) {
    if (isDsp) return null;
    if (isFamily) return '/family/reported-issues';
    return `/admin/support-tickets/${ticketId}`;
  }

  const checklistJob = extractClientChecklistJobFromNotification(notification);
  if (
    checklistJob &&
    notification.event === NOTIFICATION_EVENTS.CLIENT_CHECKLIST_READY
  ) {
    return isDsp || isFamily
      ? null
      : clientChecklistJobPath(checklistJob.clientId, checklistJob.jobId);
  }

  const formTemplateId = extractFormTemplateIdFromNotification(notification);
  if (
    formTemplateId &&
    notification.event === NOTIFICATION_EVENTS.FORM_ASSIGNED
  ) {
    const formsPath = isDsp ? '/dsp/forms' : '/admin/forms';
    return `${formsPath}?templateId=${encodeURIComponent(formTemplateId)}`;
  }

  switch (notification.event) {
    case NOTIFICATION_EVENTS.ACTION_CENTER_UPDATE:
    case NOTIFICATION_EVENTS.TASK_LIFECYCLE:
    case NOTIFICATION_EVENTS.CARE_PLAN_RENEWAL_DUE:
    case NOTIFICATION_EVENTS.TWO_TO_ONE_DISCREPANCY:
      return getActionCenterPath(role);

    case NOTIFICATION_EVENTS.SUPPORT_TICKET_UPDATE:
      return options.canViewSupportTickets
        ? isDsp
          ? null
          : isFamily
            ? '/family/reported-issues'
            : '/admin/support-tickets'
        : null;

    case NOTIFICATION_EVENTS.CARE_PLAN_VERSION_UPDATED:
      return isDsp ? '/dsp/my-clients' : '/admin/client-management';

    case NOTIFICATION_EVENTS.CLIENT_CHECKLIST_READY:
      return isDsp || isFamily ? null : '/admin/client-management';

    case NOTIFICATION_EVENTS.CLIENT_CARE_CHANGE_ACK_REQUIRED:
      // DSP: opens captive care-change modal in-app (not Action Center).
      return isDsp ? null : '/admin/client-management';

    case NOTIFICATION_EVENTS.FORM_ASSIGNED:
      return isDsp ? '/dsp/forms' : '/admin/forms';

    case NOTIFICATION_EVENTS.WORKFLOW_NOTIFICATION:
      return isDsp ? getActionCenterPath(role) : '/admin/workflows';

    case NOTIFICATION_EVENTS.CLIENT_ASSIGNED:
      return isDsp ? '/dsp/main' : null;

    case NOTIFICATION_EVENTS.SHIFT_TIME_OVERLAP:
      // Admin Shifts is not exposed in the admin sidebar. Keep the notice
      // informational instead of sending the user to a hidden surface.
      return isDsp ? '/dsp/current-shift' : null;

    default:
      if (notification.event && SHIFT_EVENTS.has(notification.event)) {
        return isDsp ? '/dsp/current-shift' : null;
      }
      return null;
  }
}

/** Blackout Times pending-exceptions surface for admins without Action Center. */
export function getBlackoutTimesExceptionPath(
  exceptionRequestId?: string | null
): string {
  const base = '/admin/blackout-times?tab=exceptions';
  if (!exceptionRequestId) return base;
  return `${base}&exceptionId=${encodeURIComponent(exceptionRequestId)}`;
}

export function getBlackoutTimesFallbackPath(
  notification: NotificationClickTarget
): string | null {
  const exceptionRequestId =
    extractBlackoutExceptionIdFromNotification(notification);
  if (!exceptionRequestId) return null;
  return getBlackoutTimesExceptionPath(exceptionRequestId);
}
