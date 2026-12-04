import { isSessionInvalidating } from '@api/sessionInvalidation';
import axios, { AxiosError } from 'axios';
import { describe, expect, it, vi, beforeEach } from 'vitest';

import {
  getErrorToastMessage,
  shouldToastQueryError
} from './shouldToastQueryError';

// `vi.mock` is hoisted above these imports, so the mock still applies.
vi.mock('@api/sessionInvalidation', () => ({
  isSessionInvalidating: vi.fn(() => false)
}));

const axiosError = (
  status: number,
  data: unknown = { success: false, message: 'Invalid session' }
) =>
  new AxiosError('fail', undefined, undefined, undefined, {
    status,
    data,
    statusText: 'Unauthorized',
    headers: {},
    config: {} as never
  });

describe('shouldToastQueryError', () => {
  beforeEach(() => {
    vi.mocked(isSessionInvalidating).mockReturnValue(false);
  });

  it('suppresses 401 and 403', () => {
    expect(shouldToastQueryError(axiosError(401))).toBe(false);
    expect(shouldToastQueryError(axiosError(403))).toBe(false);
  });

  it('allows other HTTP errors', () => {
    expect(shouldToastQueryError(axiosError(500))).toBe(true);
  });

  it('suppresses cancels and session-invalidating state', () => {
    expect(shouldToastQueryError(new axios.Cancel('No active session'))).toBe(
      false
    );
    vi.mocked(isSessionInvalidating).mockReturnValue(true);
    expect(shouldToastQueryError(axiosError(500))).toBe(false);
  });
});

describe('getErrorToastMessage', () => {
  it('reads string, array, and nested object messages', () => {
    expect(getErrorToastMessage(axiosError(400, { message: 'Nope' }))).toBe(
      'Nope'
    );
    expect(
      getErrorToastMessage(axiosError(400, { message: ['First', 'Second'] }))
    ).toBe('First');
    expect(
      getErrorToastMessage(
        axiosError(400, { message: { message: 'Nested', code: 'X' } })
      )
    ).toBe('Nested');
  });

  it('falls back when the body has no usable message', () => {
    expect(getErrorToastMessage(axiosError(500, {}))).toBe(
      'Something went wrong'
    );
    expect(getErrorToastMessage(new Error('boom'))).toBe('boom');
  });
});
