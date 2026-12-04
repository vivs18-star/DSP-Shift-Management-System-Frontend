import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';

import { summarizeError } from './safeErrorLog';

describe('summarizeError', () => {
  it('keeps only status and message from an AxiosError', () => {
    const error = new AxiosError(
      'Request failed with status code 401',
      'ERR_BAD_REQUEST',
      {
        headers: new AxiosHeaders({ Authorization: 'Bearer secret' }),
        data: JSON.stringify({ refreshToken: 'refresh-secret' })
      },
      undefined,
      {
        status: 401,
        statusText: 'Unauthorized',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { message: 'bad token', token: 'leak' }
      }
    );

    const summary = summarizeError(error);
    expect(summary).toEqual({
      status: 401,
      message: 'Request failed with status code 401'
    });
    expect(JSON.stringify(summary)).not.toContain('secret');
    expect(JSON.stringify(summary)).not.toContain('leak');
  });

  it('handles plain errors and unknown values', () => {
    expect(summarizeError(new Error('boom'))).toEqual({ message: 'boom' });
    expect(summarizeError('oops')).toEqual({ message: 'oops' });
    expect(summarizeError({ token: 'x' })).toEqual({
      message: 'Unknown error'
    });
  });
});
