import { NOTIFICATION_EVENTS } from '@constant/index';

import type { IconNameType } from '@lib/Common/Icon';

export const getNotificationIconConfig = (
  event: string | undefined
): { name: IconNameType; className: string; bgClass: string } => {
  switch (event) {
    case NOTIFICATION_EVENTS.GEOFENCE_ALERT:
      return {
        name: 'mapPin',
        className: 'stroke-error600 dark:stroke-error600',
        bgClass:
          'bg-redlight bg-opacity-30 dark:bg-opacity-100 dark:bg-[#272424]'
      };
    case NOTIFICATION_EVENTS.SHIFT_RUNNING_REMINDER:
    case NOTIFICATION_EVENTS.SHIFT_IS_RUNNING:
      return {
        name: 'clock',
        className: 'stroke-success700',
        bgClass: 'bg-success700/10 stroke-success700'
      };
    case NOTIFICATION_EVENTS.CLOCK_OUT_REMINDER:
      return {
        name: 'clock',
        className: 'stroke-error600 dark:stroke-error600',
        bgClass:
          'bg-redlight bg-opacity-30 dark:bg-opacity-100 dark:bg-[#272424]'
      };
    case NOTIFICATION_EVENTS.REMAINING_HOURS_ALERT:
      return {
        name: 'alerttriangle',
        className: 'stroke-[#E17A19] dark:stroke-[#E17A19]',
        bgClass: 'bg-orange-100 stroke-orange dark:bg-[#182525]'
      };
    case NOTIFICATION_EVENTS.WORKFLOW_NOTIFICATION:
      return {
        name: 'workflow',
        className: 'stroke-primary dark:stroke-brand200',
        bgClass:
          'bg-primary/10 stroke-primary dark:bg-base500 dark:stroke-base200'
      };
    case NOTIFICATION_EVENTS.CARE_PLAN_VERSION_UPDATED:
      return {
        name: 'alerttriangle',
        className: 'stroke-[#E17A19] dark:stroke-[#E17A19]',
        bgClass: 'bg-orange-100 stroke-orange dark:bg-[#182525]'
      };
    case NOTIFICATION_EVENTS.CLIENT_CARE_CHANGE_ACK_REQUIRED:
      return {
        name: 'alerttriangle',
        className: 'stroke-[#E17A19] dark:stroke-[#E17A19]',
        bgClass: 'bg-orange-100 stroke-orange dark:bg-[#182525]'
      };
    case NOTIFICATION_EVENTS.CARE_PLAN_RENEWAL_DUE:
      return {
        name: 'alerttriangle',
        className: 'stroke-purple',
        bgClass: 'bg-purple-100 stroke-purple dark:bg-[#172331]'
      };
    case NOTIFICATION_EVENTS.SUPPORT_TICKET_UPDATE:
      return {
        name: 'supportticket',
        className: 'stroke-primary dark:stroke-brand200',
        bgClass:
          'bg-primary/10 stroke-primary dark:bg-base500 dark:stroke-base200'
      };
    case NOTIFICATION_EVENTS.CLIENT_CHECKLIST_READY:
      return {
        name: 'aiassist',
        className: 'stroke-primary dark:stroke-brand200',
        bgClass:
          'bg-primary/10 stroke-primary dark:bg-base500 dark:stroke-base200'
      };
    case NOTIFICATION_EVENTS.ACTION_CENTER_UPDATE:
      return {
        name: 'bell',
        className: 'stroke-primary dark:stroke-brand200',
        bgClass:
          'bg-primary/10 stroke-primary dark:bg-base500 dark:stroke-base200'
      };
    default:
      return {
        name: 'bell',
        className: 'stroke-grey500',
        bgClass: 'bg-muted/60 stroke-grey500 dark:bg-base500'
      };
  }
};
