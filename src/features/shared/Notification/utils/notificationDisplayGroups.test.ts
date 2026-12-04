import { describe, expect, it } from 'vitest';

import {
  buildNotificationEventGroupSummaries,
  normalizeNotificationEventGroupId
} from './notificationDisplayGroups';

describe('normalizeNotificationEventGroupId', () => {
  it('maps legacy shift running reminder to SHIFT_IS_RUNNING', () => {
    expect(normalizeNotificationEventGroupId('SHIFT_RUNNING_REMINDER')).toBe(
      'SHIFT_IS_RUNNING'
    );
  });

  it('returns null for empty event', () => {
    expect(normalizeNotificationEventGroupId(undefined)).toBeNull();
    expect(normalizeNotificationEventGroupId(null)).toBeNull();
  });
});

describe('buildNotificationEventGroupSummaries', () => {
  it('aggregates totals, unread, and most recent per event', () => {
    const rows = buildNotificationEventGroupSummaries([
      {
        event: 'ACTION_CENTER_UPDATE',
        status: 'UNREAD',
        createdAt: '2026-10-14T10:00:00.000Z'
      },
      {
        event: 'ACTION_CENTER_UPDATE',
        status: 'READ',
        createdAt: '2026-10-13T10:00:00.000Z'
      },
      {
        event: 'SHIFT_TIME_OVERLAP',
        status: 'UNREAD',
        createdAt: '2026-10-12T10:00:00.000Z'
      },
      {
        event: 'SHIFT_RUNNING_REMINDER',
        status: 'READ',
        createdAt: '2026-10-11T10:00:00.000Z'
      }
    ]);

    const actionCenter = rows.find((r) => r.id === 'ACTION_CENTER_UPDATE');
    expect(actionCenter).toEqual({
      id: 'ACTION_CENTER_UPDATE',
      total: 2,
      unread: 1,
      mostRecentAt: '2026-10-14T10:00:00.000Z'
    });

    const overlap = rows.find((r) => r.id === 'SHIFT_TIME_OVERLAP');
    expect(overlap?.total).toBe(1);
    expect(overlap?.unread).toBe(1);

    const shiftRunning = rows.find((r) => r.id === 'SHIFT_IS_RUNNING');
    expect(shiftRunning?.total).toBe(1);
    expect(shiftRunning?.unread).toBe(0);
  });
});
