import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';

import {
  LOGIN_FAILURE_FALLBACK_MESSAGE,
  LOGIN_NETWORK_FAILURE_MESSAGE,
  LOGIN_REFUSED_FALLBACK_MESSAGE,
  getLoginFailureMessage,
  getSignInRefusalMessage
} from './loginFailureMessage';

const axiosErrorWith = (data: unknown, status = 500) => {
  const error = new AxiosError('Request failed');
  error.response = {
    data,
    status,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() }
  };
  return error;
};

describe('getLoginFailureMessage', () => {
  it('uses the server message from an API error', () => {
    expect(
      getLoginFailureMessage(axiosErrorWith({ message: 'Account is locked' }))
    ).toBe('Account is locked');
  });

  it('falls back when the API error has no usable message', () => {
    expect(getLoginFailureMessage(axiosErrorWith({}))).toBe(
      LOGIN_FAILURE_FALLBACK_MESSAGE
    );
    expect(getLoginFailureMessage(axiosErrorWith({ message: '  ' }))).toBe(
      LOGIN_FAILURE_FALLBACK_MESSAGE
    );
    expect(getLoginFailureMessage(new AxiosError('Network Error'))).toBe(
      LOGIN_FAILURE_FALLBACK_MESSAGE
    );
  });

  it('does not expose raw client-side errors (storage, IndexedDB)', () => {
    expect(
      getLoginFailureMessage(new Error('QuotaExceededError: setItem failed'))
    ).toBe(LOGIN_FAILURE_FALLBACK_MESSAGE);
  });

  it('falls back when there is no error (answer without token or user)', () => {
    expect(getLoginFailureMessage()).toBe(LOGIN_FAILURE_FALLBACK_MESSAGE);
  });
});

describe('getSignInRefusalMessage', () => {
  it("uses the API's refusal message for a made-up account", () => {
    expect(
      getSignInRefusalMessage(
        axiosErrorWith({ message: 'Invalid email or password' }, 401)
      )
    ).toBe('Invalid email or password');
  });

  it('uses the first message of a validation list', () => {
    expect(
      getSignInRefusalMessage(
        axiosErrorWith({ message: ['email must be an email'] }, 400)
      )
    ).toBe('email must be an email');
  });

  it('falls back to a refusal message for 400 / 401 / 404 without a message', () => {
    for (const status of [400, 401, 404]) {
      expect(getSignInRefusalMessage(axiosErrorWith({}, status))).toBe(
        LOGIN_REFUSED_FALLBACK_MESSAGE
      );
    }
  });

  it('maps the throttler error to the rate-limit message', () => {
    expect(
      getSignInRefusalMessage(
        axiosErrorWith({ message: 'ThrottlerException: Too Many Requests' }, 429)
      )
    ).toBe('Too many requests. Please wait a minute and try again.');
    expect(getSignInRefusalMessage(axiosErrorWith({}, 429))).toBe(
      'Too many requests. Please wait a minute and try again.'
    );
  });

  it('says the server could not be reached when there was no answer', () => {
    expect(getSignInRefusalMessage(new AxiosError('Network Error'))).toBe(
      LOGIN_NETWORK_FAILURE_MESSAGE
    );
  });

  it('falls back for server errors and non-API errors', () => {
    expect(getSignInRefusalMessage(axiosErrorWith({}, 500))).toBe(
      LOGIN_FAILURE_FALLBACK_MESSAGE
    );
    expect(getSignInRefusalMessage(new Error('boom'))).toBe(
      LOGIN_FAILURE_FALLBACK_MESSAGE
    );
  });
});
