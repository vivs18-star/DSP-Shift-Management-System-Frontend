import { afterEach, describe, expect, it, vi } from 'vitest';

import { formatDisplayTime } from './availabilityHelpers';

describe('formatDisplayTime', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('formats an HH:mm wall-clock value without Date locale conversion', () => {
    vi.spyOn(Date.prototype, 'toLocaleTimeString').mockImplementation(() => {
      throw new Error('time-only values must not use Date locale conversion');
    });

    const expected = new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'UTC'
    }).format(new Date(Date.UTC(1970, 0, 1, 8, 5)));

    expect(formatDisplayTime('08:05')).toBe(expected);
  });
});
