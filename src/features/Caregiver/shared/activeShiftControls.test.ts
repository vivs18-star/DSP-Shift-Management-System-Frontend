import { SHIFT_LOG_STATE } from '@constant/index';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  derivePauseIntervals,
  derivePauseState,
  getRunningShiftElapsedSeconds,
  mergeShiftLogs,
  shiftLogsStorageKey,
  type ShiftLogEntry
} from './activeShiftControls';

const STARTED_AT = '2026-06-22T09:00:00.000Z';
const NOW = new Date('2026-06-22T11:00:00.000Z').getTime();

const log = (status: string, timestamp: string): ShiftLogEntry => ({
  latitude: 0,
  longitude: 0,
  accuracy: 0,
  ipAddress: '',
  timestamp,
  status
});

const emptyPause = derivePauseState([]);

describe('mergeShiftLogs', () => {
  const visitId = 'visit-merge-test';
  const store = new Map<string, string>();

  beforeEach(() => {
    store.clear();
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      }
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('merges session and persisted logs instead of preferring session-only', () => {
    sessionStorage.setItem(
      shiftLogsStorageKey(visitId),
      JSON.stringify([log(SHIFT_LOG_STATE.START, '2026-06-22T09:00:00.000Z')])
    );

    const merged = mergeShiftLogs(
      {
        id: visitId,
        shiftLogs: [
          log(SHIFT_LOG_STATE.START, '2026-06-22T09:00:00.000Z'),
          log(SHIFT_LOG_STATE.LUNCH_START, '2026-06-22T10:00:00.000Z')
        ]
      } as never,
      visitId
    );

    expect(merged.map((entry) => entry.status)).toEqual([
      SHIFT_LOG_STATE.START,
      SHIFT_LOG_STATE.LUNCH_START
    ]);
  });
});

describe('derivePauseIntervals', () => {
  it('pairs multiple lunches as Lunch 1 and Lunch 2', () => {
    const intervals = derivePauseIntervals(
      [
        log(SHIFT_LOG_STATE.LUNCH_START, '2026-06-22T10:00:00.000Z'),
        log(SHIFT_LOG_STATE.LUNCH_END, '2026-06-22T10:20:00.000Z'),
        log(SHIFT_LOG_STATE.LUNCH_START, '2026-06-22T12:00:00.000Z'),
        log(SHIFT_LOG_STATE.LUNCH_END, '2026-06-22T12:15:00.000Z')
      ],
      NOW
    );

    expect(intervals).toEqual([
      {
        kind: 'lunch',
        index: 1,
        startedAt: '2026-06-22T10:00:00.000Z',
        endedAt: '2026-06-22T10:20:00.000Z',
        durationSeconds: 20 * 60
      },
      {
        kind: 'lunch',
        index: 2,
        startedAt: '2026-06-22T12:00:00.000Z',
        endedAt: '2026-06-22T12:15:00.000Z',
        durationSeconds: 15 * 60
      }
    ]);
  });

  it('pairs breaks and orders mixed lunch/break by start time', () => {
    const intervals = derivePauseIntervals(
      [
        log(SHIFT_LOG_STATE.BREAK_START, '2026-06-22T09:30:00.000Z'),
        log(SHIFT_LOG_STATE.BREAK_END, '2026-06-22T09:40:00.000Z'),
        log(SHIFT_LOG_STATE.LUNCH_START, '2026-06-22T10:00:00.000Z'),
        log(SHIFT_LOG_STATE.LUNCH_END, '2026-06-22T10:30:00.000Z'),
        log(SHIFT_LOG_STATE.BREAK_START, '2026-06-22T11:00:00.000Z'),
        log(SHIFT_LOG_STATE.BREAK_END, '2026-06-22T11:10:00.000Z')
      ],
      NOW
    );

    expect(intervals.map((row) => `${row.kind}:${row.index}`)).toEqual([
      'break:1',
      'lunch:1',
      'break:2'
    ]);
  });

  it('keeps an open lunch with duration through now', () => {
    const intervals = derivePauseIntervals(
      [log(SHIFT_LOG_STATE.LUNCH_START, '2026-06-22T10:30:00.000Z')],
      NOW
    );

    expect(intervals).toEqual([
      {
        kind: 'lunch',
        index: 1,
        startedAt: '2026-06-22T10:30:00.000Z',
        endedAt: null,
        durationSeconds: 30 * 60
      }
    ]);
  });

  it('ignores orphan END and duplicate START while open', () => {
    const intervals = derivePauseIntervals(
      [
        log(SHIFT_LOG_STATE.LUNCH_END, '2026-06-22T09:05:00.000Z'),
        log(SHIFT_LOG_STATE.LUNCH_START, '2026-06-22T10:00:00.000Z'),
        log(SHIFT_LOG_STATE.LUNCH_START, '2026-06-22T10:05:00.000Z'),
        log(SHIFT_LOG_STATE.LUNCH_END, '2026-06-22T10:20:00.000Z')
      ],
      NOW
    );

    expect(intervals).toHaveLength(1);
    expect(intervals[0].durationSeconds).toBe(20 * 60);
    expect(intervals[0].startedAt).toBe('2026-06-22T10:00:00.000Z');
  });

  it('pairs Admin clocks separately from lunch and break', () => {
    const intervals = derivePauseIntervals(
      [
        log(SHIFT_LOG_STATE.ADMIN_START, '2026-06-22T09:15:00.000Z'),
        log(SHIFT_LOG_STATE.ADMIN_END, '2026-06-22T09:45:00.000Z'),
        log(SHIFT_LOG_STATE.ADMIN_START, '2026-06-22T10:30:00.000Z')
      ],
      NOW
    );

    expect(intervals.map((row) => `${row.kind}:${row.index}`)).toEqual([
      'admin:1',
      'admin:2'
    ]);
    expect(intervals[0].durationSeconds).toBe(30 * 60);
    expect(intervals[1].endedAt).toBeNull();
  });

  it('sums multiple lunches into completedLunchSeconds for worked time', () => {
    const pause = derivePauseState([
      log(SHIFT_LOG_STATE.LUNCH_START, '2026-06-22T09:30:00.000Z'),
      log(SHIFT_LOG_STATE.LUNCH_END, '2026-06-22T09:45:00.000Z'),
      log(SHIFT_LOG_STATE.LUNCH_START, '2026-06-22T10:30:00.000Z'),
      log(SHIFT_LOG_STATE.LUNCH_END, '2026-06-22T10:45:00.000Z')
    ]);

    expect(pause.completedLunchSeconds).toBe(30 * 60);
    expect(getRunningShiftElapsedSeconds(STARTED_AT, NOW, pause)).toBe(90 * 60);
  });
});

describe('getRunningShiftElapsedSeconds', () => {
  it('counts wall-clock time when there is no lunch', () => {
    expect(getRunningShiftElapsedSeconds(STARTED_AT, NOW, emptyPause)).toBe(
      2 * 60 * 60
    );
  });

  it('does not pause for an active or completed break', () => {
    const activeBreak = derivePauseState([
      log(SHIFT_LOG_STATE.BREAK_START, '2026-06-22T10:30:00.000Z')
    ]);
    const completedBreak = derivePauseState([
      log(SHIFT_LOG_STATE.BREAK_START, '2026-06-22T10:00:00.000Z'),
      log(SHIFT_LOG_STATE.BREAK_END, '2026-06-22T10:15:00.000Z')
    ]);

    expect(getRunningShiftElapsedSeconds(STARTED_AT, NOW, activeBreak)).toBe(
      2 * 60 * 60
    );
    expect(getRunningShiftElapsedSeconds(STARTED_AT, NOW, completedBreak)).toBe(
      2 * 60 * 60
    );
  });

  it('pauses while lunch is in progress', () => {
    const pause = derivePauseState([
      log(SHIFT_LOG_STATE.LUNCH_START, '2026-06-22T10:30:00.000Z')
    ]);

    expect(getRunningShiftElapsedSeconds(STARTED_AT, NOW, pause)).toBe(90 * 60);
  });

  it('resumes after lunch is ended and logged', () => {
    const pause = derivePauseState([
      log(SHIFT_LOG_STATE.LUNCH_START, '2026-06-22T10:00:00.000Z'),
      log(SHIFT_LOG_STATE.LUNCH_END, '2026-06-22T10:30:00.000Z')
    ]);

    expect(getRunningShiftElapsedSeconds(STARTED_AT, NOW, pause)).toBe(90 * 60);
  });
});
