import { USER_ROLE } from '@api/types/user.dto';
import { NOTIFICATION_EVENTS } from '@constant/index';
import { describe, expect, it } from 'vitest';

import {
  getBlackoutTimesFallbackPath,
  getNotificationClickPath
} from './notificationClickPath';

describe('getNotificationClickPath', () => {
  const actionItemId = '11111111-2222-3333-4444-555555555555';
  const ticketId = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
  const formTemplateId = '99999999-8888-7777-6666-555555555555';

  it('opens the checklist generator on the finished job for admins', () => {
    const clientId = '12345678-1234-1234-1234-123456789abc';
    const jobId = 'abcdefab-cdef-abcd-efab-cdefabcdefab';
    const notification = {
      event: NOTIFICATION_EVENTS.CLIENT_CHECKLIST_READY,
      channel: `ccj:${clientId}:${jobId}`
    };
    expect(
      getNotificationClickPath(notification, { role: USER_ROLE.ADMIN })
    ).toBe(`/admin/client-management/${clientId}/edit?checklistJob=${jobId}`);
    expect(
      getNotificationClickPath(notification, { role: USER_ROLE.DSP })
    ).toBeNull();
  });

  it('opens an exact Action Center popup whenever an action item link exists', () => {
    expect(
      getNotificationClickPath(
        {
          event: NOTIFICATION_EVENTS.ACTION_CENTER_UPDATE,
          channel: `ac:${actionItemId}`
        },
        { role: USER_ROLE.ADMIN }
      )
    ).toBe(`/admin/action-center?actionItemId=${actionItemId}`);
  });

  it('falls back to the Action Center when an older alert has no item id', () => {
    expect(
      getNotificationClickPath(
        { event: NOTIFICATION_EVENTS.ACTION_CENTER_UPDATE, channel: 'IN_APP' },
        { role: USER_ROLE.ADMIN }
      )
    ).toBe('/admin/action-center');
  });

  it('uses the DSP Action Center route for linked DSP tasks', () => {
    expect(
      getNotificationClickPath(
        {
          event: NOTIFICATION_EVENTS.TASK_LIFECYCLE,
          channel: `ac:${actionItemId}`
        },
        { role: USER_ROLE.DSP }
      )
    ).toBe(`/dsp/action-center?actionItemId=${actionItemId}`);
  });

  it('opens linked support tickets only when permitted', () => {
    const notification = {
      event: NOTIFICATION_EVENTS.SUPPORT_TICKET_UPDATE,
      channel: `st:${ticketId}`
    };

    expect(
      getNotificationClickPath(notification, {
        role: USER_ROLE.ADMIN,
        canViewSupportTickets: true
      })
    ).toContain(ticketId);
    expect(
      getNotificationClickPath(notification, {
        role: USER_ROLE.ADMIN,
        canViewSupportTickets: false
      })
    ).toBeNull();
  });

  it('keeps family support notifications inside the family portal', () => {
    expect(
      getNotificationClickPath(
        {
          event: NOTIFICATION_EVENTS.SUPPORT_TICKET_UPDATE,
          channel: `st:${ticketId}`
        },
        { role: USER_ROLE.FAMILY, canViewSupportTickets: true }
      )
    ).toBe('/family/reported-issues');
    expect(
      getNotificationClickPath(
        {
          event: NOTIFICATION_EVENTS.SUPPORT_TICKET_UPDATE,
          channel: `st:${ticketId}`
        },
        { role: USER_ROLE.RESPONSIBLE_PARTY, canViewSupportTickets: true }
      )
    ).toBe('/family/reported-issues');
  });

  it('does not route DSP ticket notifications to the hidden tickets pages', () => {
    expect(
      getNotificationClickPath(
        {
          event: NOTIFICATION_EVENTS.SUPPORT_TICKET_UPDATE,
          channel: `st:${ticketId}`
        },
        { role: USER_ROLE.DSP, canViewSupportTickets: true }
      )
    ).toBeNull();
  });

  it('routes forms, clients, care plans, and shift alerts', () => {
    expect(
      getNotificationClickPath(
        { event: NOTIFICATION_EVENTS.FORM_ASSIGNED },
        { role: USER_ROLE.DSP }
      )
    ).toBe('/dsp/forms');
    expect(
      getNotificationClickPath(
        { event: NOTIFICATION_EVENTS.CLIENT_ASSIGNED },
        { role: USER_ROLE.DSP }
      )
    ).toBe('/dsp/main');
    expect(
      getNotificationClickPath(
        { event: NOTIFICATION_EVENTS.CARE_PLAN_VERSION_UPDATED },
        { role: USER_ROLE.ADMIN }
      )
    ).toBe('/admin/client-management');
    expect(
      getNotificationClickPath(
        { event: NOTIFICATION_EVENTS.GEOFENCE_ALERT },
        { role: USER_ROLE.DSP }
      )
    ).toBe('/dsp/current-shift');
  });

  it('opens the exact assigned form when a form link exists', () => {
    expect(
      getNotificationClickPath(
        {
          event: NOTIFICATION_EVENTS.FORM_ASSIGNED,
          channel: `form:${formTemplateId}`
        },
        { role: USER_ROLE.DSP }
      )
    ).toBe(`/dsp/forms?templateId=${formTemplateId}`);

    expect(
      getNotificationClickPath(
        {
          event: NOTIFICATION_EVENTS.FORM_ASSIGNED,
          channel: `form:${formTemplateId}`
        },
        { role: USER_ROLE.ADMIN }
      )
    ).toBe(`/admin/forms?templateId=${formTemplateId}`);
  });

  it('does not invent a destination for unknown notifications', () => {
    expect(
      getNotificationClickPath(
        { event: 'UNKNOWN_NOTIFICATION' },
        { role: USER_ROLE.ADMIN }
      )
    ).toBeNull();
  });

  it('defines a destination for every supported notification event', () => {
    const adminEvents = new Set<string>([
      NOTIFICATION_EVENTS.WORKFLOW_NOTIFICATION,
      NOTIFICATION_EVENTS.CARE_PLAN_VERSION_UPDATED,
      NOTIFICATION_EVENTS.CARE_PLAN_RENEWAL_DUE,
      NOTIFICATION_EVENTS.TWO_TO_ONE_DISCREPANCY,
      NOTIFICATION_EVENTS.SUPPORT_TICKET_UPDATE,
      NOTIFICATION_EVENTS.CLIENT_CHECKLIST_READY
    ]);
    const dspInAppModalEvents = new Set<string>([
      NOTIFICATION_EVENTS.CLIENT_CARE_CHANGE_ACK_REQUIRED
    ]);

    for (const event of Object.values(NOTIFICATION_EVENTS)) {
      const role = adminEvents.has(event) ? USER_ROLE.ADMIN : USER_ROLE.DSP;
      const path = getNotificationClickPath(
        { event },
        { role, canViewSupportTickets: true }
      );
      if (role === USER_ROLE.DSP && dspInAppModalEvents.has(event)) {
        expect(path, `${event} opens in-app modal for DSP`).toBeNull();
        continue;
      }
      expect(path, `missing click destination for ${event}`).not.toBeNull();
    }
  });

  it('routes admins to client management for care change alerts', () => {
    expect(
      getNotificationClickPath(
        { event: NOTIFICATION_EVENTS.CLIENT_CARE_CHANGE_ACK_REQUIRED },
        { role: USER_ROLE.ADMIN }
      )
    ).toBe('/admin/client-management');
  });

  it('does not route admin shift notices to the hidden shifts page', () => {
    expect(
      getNotificationClickPath(
        { event: NOTIFICATION_EVENTS.SHIFT_TIME_OVERLAP },
        { role: USER_ROLE.ADMIN }
      )
    ).toBeNull();
  });

  it('keeps a Blackout Times fallback for admins without Action Center', () => {
    const exceptionId = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
    expect(
      getBlackoutTimesFallbackPath({
        message: `DSP requested an exception. <!--rg-blackout-exception:${exceptionId}-->`
      })
    ).toBe(`/admin/blackout-times?tab=exceptions&exceptionId=${exceptionId}`);
  });
});
