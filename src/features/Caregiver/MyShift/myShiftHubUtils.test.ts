import { SHIFT_STATUS } from '@constant/index';
import { describe, expect, it } from 'vitest';

import { setPreferredTimezone } from '@/helper/preferredTimezone';

import {
  buildTodayTimeline,
  deriveAllTimeHours,
  deriveTodayStats,
  deriveTodayVisitHours,
  findActiveShift,
  findCurrentClientSummary,
  findUpcomingClientSummary,
  findUpcomingVisit,
  formatElapsedDuration,
  getClientInitials,
  isDraftShift,
  isRunningShift,
  isVisitOnLocalDay
} from './myShiftHubUtils';

import type { MyShiftClientSummary, MyShiftVisit } from './myShiftHubTypes';

const RUNNING_SHIFT_ID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const UPCOMING_SHIFT_ID = 'bbbbbbbb-cccc-4ddd-8eee-ffffffffffff';

const baseVisit = (overrides: Partial<MyShiftVisit> = {}): MyShiftVisit => {
  const visit: MyShiftVisit = {
    startedAt: '',
    endedAt: '',
    orgName: 'Org',
    serviceType: 'Wellness Check',
    synced: 1,
    draft: false,
    clientId: '',
    createdAt: '2026-06-22T08:00:00.000Z',
    updatedAt: '2026-06-22T08:00:00.000Z'
  };
  return { ...visit, ...overrides };
};

describe('myShiftHubUtils', () => {
  it('detects the newest running shift as active', () => {
    const visits = [
      baseVisit({
        id: RUNNING_SHIFT_ID,
        clientId: 'client-1',
        status: SHIFT_STATUS.RUNNING,
        startedAt: '2026-06-22T10:00:00.000Z'
      }),
      baseVisit({
        id: 'cccccccc-dddd-4eee-8fff-000000000001',
        clientId: 'client-2',
        status: SHIFT_STATUS.RUNNING,
        startedAt: '2026-06-22T11:00:00.000Z'
      })
    ];

    expect(findActiveShift(visits)?.clientId).toBe('client-2');
    expect(isRunningShift(visits[0])).toBe(true);
  });

  it('prefers RUNNING over a newer PENDING_CLOCKIN shift for active shift', () => {
    const visits = [
      baseVisit({
        id: RUNNING_SHIFT_ID,
        clientId: 'client-running',
        status: SHIFT_STATUS.RUNNING,
        startedAt: '2026-07-01T13:10:00.000Z'
      }),
      baseVisit({
        id: UPCOMING_SHIFT_ID,
        clientId: 'client-pending',
        status: SHIFT_STATUS.PENDING_CLOCKIN,
        startedAt: '2026-07-01T13:34:00.000Z',
        scheduledStartAt: '2026-07-01T13:34:00.000Z'
      })
    ];

    expect(findActiveShift(visits)?.clientId).toBe('client-running');
    expect(
      findUpcomingVisit(visits, new Date('2026-07-01T14:00:00.000Z'))?.clientId
    ).toBe('client-pending');
  });

  it('resolves current and upcoming clients from visit and cache data', () => {
    const visits = [
      baseVisit({
        id: RUNNING_SHIFT_ID,
        clientId: 'client-1',
        status: SHIFT_STATUS.RUNNING,
        startedAt: '2026-06-22T10:00:00.000Z'
      }),
      baseVisit({
        id: UPCOMING_SHIFT_ID,
        clientId: 'client-2',
        status: SHIFT_STATUS.PENDING_CLOCKIN,
        scheduledStartAt: '2026-06-22T14:00:00.000Z'
      })
    ];

    const clientsById: Record<string, MyShiftClientSummary> = {
      'client-1': {
        clientId: 'client-1',
        firstName: 'Alex',
        lastName: 'River',
        primaryContactName: 'Sam River',
        primaryContactPhone: '+1 555-111-2222'
      },
      'client-2': {
        clientId: 'client-2',
        firstName: 'Jordan',
        lastName: 'Grand'
      }
    };

    expect(findCurrentClientSummary(visits, clientsById)).toEqual(
      clientsById['client-1']
    );
    expect(
      findUpcomingClientSummary(
        visits,
        clientsById,
        new Date('2026-06-22T12:00:00.000Z')
      )
    ).toEqual(clientsById['client-2']);
    expect(
      findUpcomingVisit(visits, new Date('2026-06-22T12:00:00.000Z'))?.id
    ).toBe(UPCOMING_SHIFT_ID);
  });

  it('includes scheduled drafts in upcoming client and skips incomplete drafts', () => {
    const now = new Date('2026-06-23T12:00:00.000Z');
    const scheduledDraft = baseVisit({
      id: '378921b2-960c-43e9-b2c2-330d44b167e4',
      clientId: 'client-draft',
      status: SHIFT_STATUS.DRAFT,
      draft: true,
      scheduledStartAt: '2026-06-25T09:00:00.000Z'
    });
    const incompleteDraft = baseVisit({
      id: 'cccccccc-dddd-4eee-8fff-000000000099',
      clientId: 'client-draft',
      status: SHIFT_STATUS.DRAFT,
      draft: true
    });
    const pendingVisit = baseVisit({
      id: UPCOMING_SHIFT_ID,
      clientId: 'client-2',
      status: SHIFT_STATUS.PENDING_CLOCKIN,
      scheduledStartAt: '2026-06-25T14:00:00.000Z'
    });

    expect(isDraftShift(scheduledDraft)).toBe(true);
    expect(findUpcomingVisit([scheduledDraft], now)?.id).toBe(
      '378921b2-960c-43e9-b2c2-330d44b167e4'
    );
    expect(findUpcomingVisit([incompleteDraft], now)).toBeUndefined();
    expect(findUpcomingVisit([scheduledDraft, pendingVisit], now)?.id).toBe(
      '378921b2-960c-43e9-b2c2-330d44b167e4'
    );
  });

  it('derives today stats and elapsed duration formatting', () => {
    const visits = [
      baseVisit({
        id: RUNNING_SHIFT_ID,
        clientId: 'client-1',
        status: SHIFT_STATUS.RUNNING,
        startedAt: '2026-06-22T09:00:00.000Z',
        scheduledStartAt: '2026-06-22T09:00:00.000Z'
      }),
      baseVisit({
        id: UPCOMING_SHIFT_ID,
        clientId: 'client-2',
        status: SHIFT_STATUS.COMPLETED,
        startedAt: '2026-06-22T07:00:00.000Z',
        endedAt: '2026-06-22T08:00:00.000Z',
        scheduledStartAt: '2026-06-22T07:00:00.000Z'
      }),
      baseVisit({
        id: 'cccccccc-dddd-4eee-8fff-000000000002',
        clientId: 'client-3',
        status: SHIFT_STATUS.PENDING_CLOCKIN,
        scheduledStartAt: '2026-06-22T15:00:00.000Z'
      })
    ];

    const stats = deriveTodayStats(
      visits,
      { today: 3, thisWeek: 5, thisMonth: 12, totalCompleted: 40 },
      '2026-06-22'
    );

    expect(stats.scheduledToday).toBe(3);
    expect(stats.completedToday).toBe(1);
    expect(stats.hoursWorkedToday).toBeGreaterThan(0);
    expect(stats.dashboard?.today).toBe(3);
    expect(
      formatElapsedDuration(
        '2026-06-22T09:00:00.000Z',
        new Date('2026-06-22T10:30:45.000Z').getTime()
      )
    ).toBe('01:30:45');
  });

  it('groups visits by the preferred timezone calendar day', () => {
    const rolloverVisit = baseVisit({
      scheduledStartAt: '2026-06-23T04:30:00.000Z'
    });

    setPreferredTimezone('America/Los_Angeles');
    expect(isVisitOnLocalDay(rolloverVisit, '2026-06-22')).toBe(true);

    setPreferredTimezone('America/New_York');
    expect(isVisitOnLocalDay(rolloverVisit, '2026-06-22')).toBe(false);
  });

  it('builds shift activity milestones from running shift logs', () => {
    const runningShift = baseVisit({
      id: RUNNING_SHIFT_ID,
      clientId: 'client-1',
      status: SHIFT_STATUS.RUNNING,
      startedAt: '2026-06-22T08:00:00.000Z',
      shiftLogs: JSON.stringify([
        {
          status: 'START',
          timestamp: '2026-06-22T08:00:00.000Z',
          latitude: 0,
          longitude: 0,
          accuracy: 0,
          ipAddress: ''
        },
        {
          status: 'LUNCH_START',
          timestamp: '2026-06-22T12:00:00.000Z',
          latitude: 0,
          longitude: 0,
          accuracy: 0,
          ipAddress: ''
        },
        {
          status: 'LUNCH_END',
          timestamp: '2026-06-22T12:30:00.000Z',
          latitude: 0,
          longitude: 0,
          accuracy: 0,
          ipAddress: ''
        }
      ])
    });

    const timeline = buildTodayTimeline({
      activeShift: runningShift,
      todayVisits: [runningShift],
      now: new Date('2026-06-22T13:00:00.000Z')
    });

    expect(timeline).toHaveLength(3);
    expect(timeline.map((item) => item.kind)).toEqual([
      'shift_start',
      'lunch_start',
      'lunch_end'
    ]);
    expect(timeline[0]).toMatchObject({
      kind: 'shift_start',
      status: 'in_progress',
      label: 'Shift Started'
    });
    expect(timeline[1]).toMatchObject({
      kind: 'lunch_start',
      status: 'completed',
      label: 'Lunch Break Started'
    });
    expect(timeline[2]).toMatchObject({
      kind: 'lunch_end',
      status: 'completed',
      label: 'Lunch Break Ended'
    });
  });

  it('shows Shift Started as in progress while pending client clock-in', () => {
    const pendingClockIn = baseVisit({
      id: RUNNING_SHIFT_ID,
      clientId: 'client-1',
      status: SHIFT_STATUS.PENDING_CLOCKIN,
      startedAt: '2026-06-30T23:04:00.000Z',
      scheduledStartAt: '2026-06-30T22:45:00.000Z'
    });

    const timeline = buildTodayTimeline({
      todayVisits: [pendingClockIn],
      now: new Date('2026-06-30T23:10:00.000Z')
    });

    expect(isRunningShift(pendingClockIn)).toBe(true);
    expect(timeline).toHaveLength(1);
    expect(timeline[0]).toMatchObject({
      kind: 'shift_start',
      status: 'in_progress',
      label: 'Shift Started'
    });
  });

  it('shows only Shift Started before clock-in', () => {
    const scheduled = baseVisit({
      id: UPCOMING_SHIFT_ID,
      clientId: 'client-2',
      status: SHIFT_STATUS.DRAFT,
      draft: true,
      scheduledStartAt: '2026-06-22T14:00:00.000Z'
    });

    const timeline = buildTodayTimeline({
      todayVisits: [scheduled],
      now: new Date('2026-06-22T09:00:00.000Z')
    });

    expect(timeline).toHaveLength(1);
    expect(timeline[0]).toMatchObject({
      kind: 'shift_start',
      status: 'upcoming',
      label: 'Shift Started'
    });
  });

  it('shows break milestones only after they happen', () => {
    const runningShift = baseVisit({
      id: RUNNING_SHIFT_ID,
      clientId: 'client-1',
      status: SHIFT_STATUS.RUNNING,
      startedAt: '2026-06-22T08:00:00.000Z',
      shiftLogs: JSON.stringify([
        {
          status: 'START',
          timestamp: '2026-06-22T08:00:00.000Z',
          latitude: 0,
          longitude: 0,
          accuracy: 0,
          ipAddress: ''
        },
        {
          status: 'BREAK_START',
          timestamp: '2026-06-22T10:00:00.000Z',
          latitude: 0,
          longitude: 0,
          accuracy: 0,
          ipAddress: ''
        }
      ])
    });

    const timeline = buildTodayTimeline({
      activeShift: runningShift,
      todayVisits: [runningShift]
    });

    expect(timeline.map((item) => item.kind)).toEqual([
      'shift_start',
      'break_start'
    ]);
    expect(timeline[1]).toMatchObject({
      kind: 'break_start',
      status: 'in_progress',
      label: 'Break Started'
    });
  });

  it('returns an empty timeline when there is no shift activity today', () => {
    expect(
      buildTodayTimeline({
        todayVisits: [],
        now: new Date('2026-06-22T09:00:00.000Z')
      })
    ).toEqual([]);
  });

  it('builds client initials for avatar fallback', () => {
    expect(
      getClientInitials({
        clientId: 'client-1',
        firstName: 'Alex',
        lastName: 'River'
      })
    ).toBe('AR');
  });

  it('derives all-time and today visit hours from visit records', () => {
    const visits = [
      baseVisit({
        id: RUNNING_SHIFT_ID,
        startedAt: '2026-06-22T08:00:00.000Z',
        endedAt: '2026-06-22T10:00:00.000Z',
        status: SHIFT_STATUS.COMPLETED
      }),
      baseVisit({
        id: UPCOMING_SHIFT_ID,
        clientId: 'client-2',
        scheduledStartAt: '2026-06-22T12:00:00.000Z',
        scheduledEndAt: '2026-06-22T14:30:00.000Z',
        status: SHIFT_STATUS.PENDING_CLOCKIN
      })
    ];

    expect(deriveAllTimeHours(visits)).toBe(2);
    expect(deriveTodayVisitHours(visits, '2026-06-22')).toBe(4.5);
  });
});
