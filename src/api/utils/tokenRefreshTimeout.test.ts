import { AxiosError } from 'axios';
import { describe, expect, it } from 'vitest';

import { isTokenRefreshTimeout } from './tokenRefreshTimeout';
import { TimeoutError, withTimeout } from './withTimeout';

describe('isTokenRefreshTimeout (#968)', () => {
  it('treats a hung refresh as a timeout, not a rejected session', async () => {
    const hung = withTimeout(new Promise<never>(() => {}), 1, 'Refresh');
    const error = await hung.catch((err: unknown) => err);
    expect(error).toBeInstanceOf(TimeoutError);
    expect(isTokenRefreshTimeout(error)).toBe(true);
  });

  it('treats an axios request timeout without a response as a timeout', () => {
    expect(
      isTokenRefreshTimeout(new AxiosError('timeout', 'ECONNABORTED'))
    ).toBe(true);
    expect(isTokenRefreshTimeout(new AxiosError('timeout', 'ETIMEDOUT'))).toBe(
      true
    );
  });

  it('keeps signing out when the server refused the refresh', () => {
    const refused = new AxiosError(
      'Unauthorized',
      'ERR_BAD_REQUEST',
      undefined,
      undefined,
      {
        status: 401,
        statusText: 'Unauthorized',
        data: {},
        headers: {},
        config: {} as never
      }
    );
    expect(isTokenRefreshTimeout(refused)).toBe(false);
    expect(isTokenRefreshTimeout(new Error('boom'))).toBe(false);
    expect(isTokenRefreshTimeout(null)).toBe(false);
  });
});
