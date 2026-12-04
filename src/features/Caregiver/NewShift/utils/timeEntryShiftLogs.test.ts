import { describe, expect, it } from 'vitest';

import {
  buildTimeEntryShiftLogs,
  validateManualPauseIntervals
} from './timeEntryShiftLogs';

describe('timeEntryShiftLogs', () => {
  it('builds start, pause, and end logs in chronological order', () => {
    const logs = buildTimeEntryShiftLogs({
      startedAt: '2026-09-09T09:00:00.000Z',
      endedAt: '2026-09-09T17:00:00.000Z',
      lunchIntervals: [
        {
          id: '1',
          kind: 'lunch',
          startedAt: '2026-09-09T12:00:00.000Z',
          endedAt: '2026-09-09T12:30:00.000Z'
        }
      ],
      breakIntervals: [
        {
          id: '2',
          kind: 'break',
          startedAt: '2026-09-09T15:00:00.000Z',
          endedAt: '2026-09-09T15:10:00.000Z'
        }
      ]
    });

    expect(logs.map((log) => log.status)).toEqual([
      'START',
      'LUNCH_START',
      'LUNCH_END',
      'BREAK_START',
      'BREAK_END',
      'END'
    ]);
  });

  it('rejects overlapping pause intervals', () => {
    const error = validateManualPauseIntervals(
      [
        {
          id: '1',
          kind: 'lunch',
          startedAt: '2026-09-09T12:00:00.000Z',
          endedAt: '2026-09-09T13:00:00.000Z'
        },
        {
          id: '2',
          kind: 'break',
          startedAt: '2026-09-09T12:30:00.000Z',
          endedAt: '2026-09-09T12:45:00.000Z'
        }
      ],
      '2026-09-09T09:00:00.000Z',
      '2026-09-09T17:00:00.000Z'
    );

    expect(error).toBe('pauseOverlap');
  });
});
