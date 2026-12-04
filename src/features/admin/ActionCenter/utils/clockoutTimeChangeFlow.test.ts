import { describe, expect, it } from 'vitest';

import {
  getClockoutTimeChangeContext,
  getClockoutTimeChangeRequestId,
  isClockoutTimeChangeTask
} from './clockoutTimeChangeFlow';

import type { ActionItem } from '../api/types';

const baseTask = {
  id: 'task-1',
  orgId: 'org-1',
  type: 'TASK',
  alertType: 'CLOCKOUT_TIME_CHANGE_REQUEST',
  status: 'PENDING',
  priority: 'MEDIUM',
  title: 'Clock-Out Time Change Request',
  details: 'Review requested clock-out time',
  createdAt: '2026-08-20T10:00:00.000Z',
  updatedAt: '2026-08-20T10:00:00.000Z',
  visitId: 'visit-1',
  context: {
    adjustmentRequestId: 'req-1',
    visitId: 'visit-1',
    currentEndedAt: '2026-08-20T18:00:00.000Z',
    requestedEndedAt: '2026-08-20T17:30:00.000Z',
    timeChangeReason: 'Forgot to clock out at the end of shift'
  }
} as ActionItem;

describe('clockoutTimeChangeFlow', () => {
  it('identifies pending clock-out time change tasks', () => {
    expect(isClockoutTimeChangeTask(baseTask)).toBe(true);
    expect(isClockoutTimeChangeTask({ ...baseTask, status: 'APPROVED' })).toBe(
      false
    );
  });

  it('reads request id and context from task payload', () => {
    expect(getClockoutTimeChangeRequestId(baseTask)).toBe('req-1');
    expect(getClockoutTimeChangeContext(baseTask)).toEqual({
      adjustmentRequestId: 'req-1',
      visitId: 'visit-1',
      currentEndedAt: '2026-08-20T18:00:00.000Z',
      requestedEndedAt: '2026-08-20T17:30:00.000Z',
      timeChangeReason: 'Forgot to clock out at the end of shift'
    });
  });
});
