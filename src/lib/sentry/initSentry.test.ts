import { describe, expect, it } from 'vitest';

import { scrubSentryEvent } from './initSentry';

describe('scrubSentryEvent', () => {
  it('drops response.data from the response context but keeps status', () => {
    const event = scrubSentryEvent({
      contexts: {
        response: { status: 500, data: { email: 'a@b.c', token: 'secret' } }
      }
    });
    expect(event.contexts?.response).toEqual({ status: 500 });
  });

  it('drops request bodies and response payloads in extra', () => {
    const event = scrubSentryEvent({
      request: { url: 'https://x.test/a', data: { password: 'p' } },
      extra: {
        response: { body: 'x' },
        axios: { status: 400, data: { message: 'pii' } },
        componentStack: 'stack'
      }
    });
    expect(event.request).not.toHaveProperty('data');
    expect(event.extra).not.toHaveProperty('response');
    expect(event.extra?.axios).toEqual({ status: 400 });
    expect(event.extra?.componentStack).toBe('stack');
  });

  it('filters auth headers and token query params', () => {
    const event = scrubSentryEvent({
      request: {
        url: 'https://x.test/set-password?token=abc&lang=en',
        headers: { Authorization: 'Bearer t', Accept: 'json' }
      }
    });
    expect(event.request?.url).toBe(
      'https://x.test/set-password?token=[Filtered]&lang=en'
    );
    expect(event.request?.headers).toEqual({
      Authorization: '[Filtered]',
      Accept: 'json'
    });
  });
});
