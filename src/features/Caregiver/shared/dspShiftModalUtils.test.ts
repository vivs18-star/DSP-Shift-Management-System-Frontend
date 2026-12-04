import { SHIFT_STATUS } from '@constant/index';
import { describe, expect, it } from 'vitest';

import { resolveShiftModalIntent } from './dspShiftModalUtils';

describe('resolveShiftModalIntent', () => {
  it('opens approved shifts in read-only view details', () => {
    expect(
      resolveShiftModalIntent({
        id: 'visit-1',
        status: SHIFT_STATUS.APPROVED
      })
    ).toBe('view');
  });

  it('still allows editing unlocked completed shifts', () => {
    expect(
      resolveShiftModalIntent({
        id: 'visit-2',
        status: SHIFT_STATUS.COMPLETED,
        endedAt: new Date().toISOString()
      })
    ).toBe('edit');
  });
});
