import { SHIFT_LOG_STATE } from '@constant/index';
import { describe, expect, it } from 'vitest';

import { resolvePauseIntervalsFromVisit } from './resolvePauseIntervalsFromVisit';

describe('resolvePauseIntervalsFromVisit', () => {
  it('prefers breakIntervals over empty shiftLogHistory', () => {
    const intervals = resolvePauseIntervalsFromVisit({
      shiftLogHistory: [],
      shiftLogs: JSON.stringify([
        {
          status: SHIFT_LOG_STATE.LUNCH_START,
          timestamp: '2026-08-21T15:15:00.000Z',
          latitude: 0,
          longitude: 0,
          accuracy: 0,
          ipAddress: ''
        },
        {
          status: SHIFT_LOG_STATE.LUNCH_END,
          timestamp: '2026-08-21T15:15:23.000Z',
          latitude: 0,
          longitude: 0,
          accuracy: 0,
          ipAddress: ''
        }
      ]),
      breakIntervals: [
        {
          type: 'BREAK',
          startedAt: '2026-08-21T15:14:00.000Z',
          endedAt: '2026-08-21T15:14:40.000Z'
        },
        {
          type: 'LUNCH',
          startedAt: '2026-08-21T15:15:00.000Z',
          endedAt: '2026-08-21T15:15:23.000Z'
        }
      ]
    });

    expect(intervals).toHaveLength(2);
    expect(intervals[0]).toMatchObject({
      kind: 'break',
      index: 1,
      durationSeconds: 40
    });
    expect(intervals[1]).toMatchObject({
      kind: 'lunch',
      index: 1,
      durationSeconds: 23
    });
  });

  it('includes Admin intervals from breakIntervals', () => {
    const intervals = resolvePauseIntervalsFromVisit({
      breakIntervals: [
        {
          type: 'ADMIN',
          startedAt: '2026-08-21T15:16:00.000Z',
          endedAt: '2026-08-21T15:26:00.000Z'
        }
      ]
    });

    expect(intervals).toEqual([
      expect.objectContaining({
        kind: 'admin',
        index: 1,
        durationSeconds: 600
      })
    ]);
  });

  it('falls back to shiftLogs when history is empty', () => {
    const intervals = resolvePauseIntervalsFromVisit({
      shiftLogHistory: [],
      shiftLogs: [
        {
          status: SHIFT_LOG_STATE.BREAK_START,
          timestamp: '2026-08-21T15:14:00.000Z',
          latitude: 0,
          longitude: 0,
          accuracy: 0,
          ipAddress: ''
        },
        {
          status: SHIFT_LOG_STATE.BREAK_END,
          timestamp: '2026-08-21T15:14:09.000Z',
          latitude: 0,
          longitude: 0,
          accuracy: 0,
          ipAddress: ''
        }
      ]
    });

    expect(intervals).toHaveLength(1);
    expect(intervals[0]).toMatchObject({
      kind: 'break',
      index: 1,
      durationSeconds: 9
    });
  });

  it('uses shiftLogs when history has only START/END', () => {
    const intervals = resolvePauseIntervalsFromVisit({
      shiftLogHistory: [
        {
          status: 'START',
          timestamp: '2026-08-21T15:14:00.000Z'
        },
        {
          status: 'END',
          timestamp: '2026-08-21T15:23:00.000Z'
        }
      ],
      shiftLogs: [
        {
          status: SHIFT_LOG_STATE.BREAK_START,
          timestamp: '2026-08-21T15:14:00.000Z',
          latitude: 0,
          longitude: 0,
          accuracy: 0,
          ipAddress: ''
        },
        {
          status: SHIFT_LOG_STATE.BREAK_END,
          timestamp: '2026-08-21T15:14:09.000Z',
          latitude: 0,
          longitude: 0,
          accuracy: 0,
          ipAddress: ''
        },
        {
          status: 'START',
          timestamp: '2026-08-21T15:14:00.000Z',
          latitude: 0,
          longitude: 0,
          accuracy: 0,
          ipAddress: ''
        }
      ]
    });

    expect(intervals).toHaveLength(1);
    expect(intervals[0].kind).toBe('break');
  });
});
