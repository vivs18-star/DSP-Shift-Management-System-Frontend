import { NOTIFICATION_EVENTS } from '@constant/index';
import { describe, expect, it } from 'vitest';

import { getNotificationIconConfig } from './notificationIconConfig';

describe('getNotificationIconConfig', () => {
  it('maps geofence alerts to the map pin icon', () => {
    expect(
      getNotificationIconConfig(NOTIFICATION_EVENTS.GEOFENCE_ALERT).name
    ).toBe('mapPin');
  });

  it('maps shift running events to the clock icon', () => {
    expect(
      getNotificationIconConfig(NOTIFICATION_EVENTS.SHIFT_IS_RUNNING).name
    ).toBe('clock');
    expect(
      getNotificationIconConfig(NOTIFICATION_EVENTS.SHIFT_RUNNING_REMINDER).name
    ).toBe('clock');
  });

  it('maps workflow notifications to the workflow icon', () => {
    expect(
      getNotificationIconConfig(NOTIFICATION_EVENTS.WORKFLOW_NOTIFICATION).name
    ).toBe('workflow');
  });

  it('maps support ticket updates to the support ticket icon', () => {
    expect(
      getNotificationIconConfig(NOTIFICATION_EVENTS.SUPPORT_TICKET_UPDATE).name
    ).toBe('supportticket');
  });

  it('falls back to bell for unknown events', () => {
    expect(getNotificationIconConfig('UNKNOWN_EVENT').name).toBe('bell');
    expect(getNotificationIconConfig(undefined).name).toBe('bell');
  });
});
