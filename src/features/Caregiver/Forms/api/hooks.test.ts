// @vitest-environment jsdom
import { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  listMyForms: vi.fn()
}));

vi.mock('./repository', () => ({
  dspFormsRepository: {
    listMyForms: mocks.listMyForms,
    getMySubmission: vi.fn(),
    createSubmission: vi.fn()
  }
}));

vi.mock('@api/index', () => ({
  useQuery: vi.fn(),
  useMutation: vi.fn()
}));

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: vi.fn()
}));

import { TimeoutError } from '@api/utils/withTimeout';

import {
  MY_FORMS_LOOKUP_TIMEOUT_MS,
  shouldRetryDspForms,
  useDspForms
} from './hooks';

import { useQuery } from '@api/index';

type CapturedOptions = {
  queryFn: () => Promise<unknown>;
  networkMode?: string;
  retry: (failureCount: number, error: unknown) => boolean;
};

const lastOptions = () =>
  vi.mocked(useQuery).mock.calls.at(-1)?.[0] as unknown as CapturedOptions;

const axiosError = (status?: number, code?: string) =>
  new AxiosError(
    'failed',
    code,
    undefined,
    null,
    status
      ? {
          status,
          statusText: '',
          data: {},
          headers: {},
          config: { headers: new AxiosHeaders() }
        }
      : undefined
  );

describe('useDspForms (/dsp/forms stuck on skeletons, #1056)', () => {
  beforeEach(() => {
    mocks.listMyForms.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns the my-forms envelope', async () => {
    mocks.listMyForms.mockResolvedValue({ data: [], message: 'ok' });
    useDspForms();
    await expect(lastOptions().queryFn()).resolves.toEqual({
      data: [],
      message: 'ok'
    });
  });

  it('settles instead of leaving the list on skeletons when the request never answers', async () => {
    vi.useFakeTimers();
    mocks.listMyForms.mockReturnValue(new Promise(() => undefined));

    useDspForms();
    const pending = lastOptions().queryFn();
    const assertion = expect(pending).rejects.toBeInstanceOf(TimeoutError);
    await vi.advanceTimersByTimeAsync(MY_FORMS_LOOKUP_TIMEOUT_MS);
    await assertion;
  });

  it('does not pause offline (a paused query would keep the skeletons forever)', () => {
    useDspForms();
    expect(lastOptions().networkMode).toBe('always');
    expect(lastOptions().retry).toBe(shouldRetryDspForms);
  });
});

describe('shouldRetryDspForms', () => {
  it('retries a transient failure once', () => {
    expect(shouldRetryDspForms(0, axiosError(500))).toBe(true);
    expect(shouldRetryDspForms(1, axiosError(500))).toBe(false);
  });

  it('does not retry auth, missing or timed-out requests', () => {
    expect(shouldRetryDspForms(0, axiosError(401))).toBe(false);
    expect(shouldRetryDspForms(0, axiosError(403))).toBe(false);
    expect(shouldRetryDspForms(0, axiosError(404))).toBe(false);
    expect(shouldRetryDspForms(0, axiosError(undefined, 'ECONNABORTED'))).toBe(
      false
    );
    expect(
      shouldRetryDspForms(0, new TimeoutError('Loading forms', 1))
    ).toBe(false);
  });
});
