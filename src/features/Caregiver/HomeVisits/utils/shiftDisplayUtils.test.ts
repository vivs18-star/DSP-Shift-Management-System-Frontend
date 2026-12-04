import { SHIFT_STATUS } from '@constant/index';
import { describe, expect, it } from 'vitest';

import { shiftStatusLabelFor } from './shiftDisplayUtils';

const t = ((key: string) => {
  const labels: Record<string, string> = {
    'shifts.listRow.pendingClockin': 'Pending Client Clockin',
    'shifts.listRow.running': 'Running',
    'shifts.listRow.draft': 'Draft',
    'shifts.listRow.completed': 'Completed',
    'shifts.listRow.approved': 'Approved'
  };
  return labels[key] ?? key;
}) as Parameters<typeof shiftStatusLabelFor>[1];

describe('shiftStatusLabelFor', () => {
  it('localizes approved status instead of returning the raw enum', () => {
    expect(shiftStatusLabelFor(SHIFT_STATUS.APPROVED, t)).toBe('Approved');
  });
});
