import { AxiosError } from 'axios';
import { describe, expect, it } from 'vitest';

import { isClockInOfflineEligibleError } from './clockInOfflineEligibility';

const axiosWithStatus = (status: number) =>
  new AxiosError('fail', undefined, undefined, undefined, {
    status,
    data: { success: false, message: 'Nope' },
    statusText: 'Error',
    headers: {},
    config: {} as never
  });

describe('isClockInOfflineEligibleError', () => {
  it('allows offline queue only when there is no HTTP response', () => {
    expect(isClockInOfflineEligibleError(new Error('network'))).toBe(true);
    expect(isClockInOfflineEligibleError(new AxiosError('timeout'))).toBe(true);
    expect(isClockInOfflineEligibleError(axiosWithStatus(403))).toBe(false);
    expect(isClockInOfflineEligibleError(axiosWithStatus(400))).toBe(false);
    expect(isClockInOfflineEligibleError(axiosWithStatus(500))).toBe(false);
  });
});
