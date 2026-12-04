// @vitest-environment jsdom
import { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getForMe: vi.fn(),
  getMediaForMe: vi.fn(),
  listForMe: vi.fn()
}));

vi.mock('./repositories/trainingHub', () => ({
  trainingHubRepository: {
    getForMe: mocks.getForMe,
    getMediaForMe: mocks.getMediaForMe,
    listForMe: mocks.listForMe
  }
}));

vi.mock('.', () => ({
  useQuery: vi.fn(),
  useMutation: vi.fn()
}));

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: vi.fn(),
  keepPreviousData: vi.fn()
}));

import {
  TRAINING_CATALOG_FALLBACK_LIMIT,
  TRAINING_DETAIL_LOOKUP_TIMEOUT_MS,
  TRAINING_DETAIL_REQUEST_TIMEOUT_MS,
  shouldRetryTrainingDetail,
  trainingMediaLookupId,
  trainingPositionIndex,
  useGetTrainingHubDetail,
  useGetTrainingHubMedia
} from './trainingHub';
import { TimeoutError } from './utils/withTimeout';

import { useQuery } from '.';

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

type CapturedOptions = {
  queryFn: () => Promise<unknown>;
  enabled: boolean;
  retry: (failureCount: number, error: unknown) => boolean;
};

const lastOptions = () =>
  vi.mocked(useQuery).mock.calls.at(-1)?.[0] as unknown as CapturedOptions;

describe('useGetTrainingHubDetail (training video page, #1047)', () => {
  beforeEach(() => {
    mocks.getForMe.mockReset();
    mocks.getMediaForMe.mockReset();
    mocks.listForMe.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('bounds the detail request with an axios timeout', async () => {
    mocks.getForMe.mockResolvedValue({ data: { id: 'v1', title: 'Test' } });

    useGetTrainingHubDetail('v1');
    const options = lastOptions();
    expect(options.enabled).toBe(true);

    await expect(options.queryFn()).resolves.toEqual({
      data: { id: 'v1', title: 'Test' }
    });
    expect(mocks.getForMe).toHaveBeenCalledWith('v1', {
      timeout: TRAINING_DETAIL_REQUEST_TIMEOUT_MS
    });
  });

  it('settles instead of leaving the page on Loading… when the request never answers', async () => {
    vi.useFakeTimers();
    mocks.getForMe.mockReturnValue(new Promise(() => undefined));

    useGetTrainingHubDetail('v1');
    const pending = lastOptions().queryFn();
    const assertion = expect(pending).rejects.toBeInstanceOf(TimeoutError);
    await vi.advanceTimersByTimeAsync(TRAINING_DETAIL_LOOKUP_TIMEOUT_MS);
    await assertion;
  });

  it('bounds the media request the same way', async () => {
    vi.useFakeTimers();
    mocks.getMediaForMe.mockReturnValue(new Promise(() => undefined));

    useGetTrainingHubMedia('v1');
    const pending = lastOptions().queryFn();
    const assertion = expect(pending).rejects.toBeInstanceOf(TimeoutError);
    await vi.advanceTimersByTimeAsync(TRAINING_DETAIL_LOOKUP_TIMEOUT_MS);
    await assertion;
    expect(mocks.getMediaForMe).toHaveBeenCalledWith('v1', {
      timeout: TRAINING_DETAIL_REQUEST_TIMEOUT_MS
    });
  });

  it('is disabled without an id', () => {
    useGetTrainingHubDetail('');
    expect(lastOptions().enabled).toBe(false);
  });
});

describe('useGetTrainingHubDetail catalog fallback (#1054)', () => {
  const video = {
    id: 'v1',
    title: 'Test',
    contentType: 'VIDEO',
    mediaUrl: 'https://signed.example/test.mp4'
  };

  beforeEach(() => {
    mocks.getForMe.mockReset();
    mocks.listForMe.mockReset();
  });

  it('renders the video from the learner catalog when the detail request fails', async () => {
    mocks.getForMe.mockRejectedValue(axiosError(400));
    mocks.listForMe.mockResolvedValue({
      data: { items: [{ id: 'other', title: 'Other' }, video], total: 2 }
    });

    useGetTrainingHubDetail('v1');
    const result = (await lastOptions().queryFn()) as { data: unknown };

    expect(result.data).toEqual(video);
    expect(mocks.listForMe).toHaveBeenCalledWith(
      { page: 1, limit: TRAINING_CATALOG_FALLBACK_LIMIT },
      { timeout: TRAINING_DETAIL_REQUEST_TIMEOUT_MS }
    );
  });

  it('also recovers from a server error on the detail endpoint', async () => {
    mocks.getForMe.mockRejectedValue(axiosError(500));
    mocks.listForMe.mockResolvedValue({ data: { items: [video], total: 1 } });

    useGetTrainingHubDetail('v1');
    await expect(lastOptions().queryFn()).resolves.toMatchObject({
      data: video
    });
  });

  it('keeps the original error when the catalog does not list the item', async () => {
    const original = axiosError(404);
    mocks.getForMe.mockRejectedValue(original);
    mocks.listForMe.mockResolvedValue({ data: { items: [], total: 0 } });

    useGetTrainingHubDetail('v1');
    await expect(lastOptions().queryFn()).rejects.toBe(original);
  });

  it('keeps the original error when the catalog request fails too', async () => {
    const original = axiosError(500);
    mocks.getForMe.mockRejectedValue(original);
    mocks.listForMe.mockRejectedValue(axiosError(500));

    useGetTrainingHubDetail('v1');
    await expect(lastOptions().queryFn()).rejects.toBe(original);
  });

  it('does not query the catalog for auth errors or timeouts', async () => {
    mocks.getForMe.mockRejectedValue(axiosError(401));
    useGetTrainingHubDetail('v1');
    await expect(lastOptions().queryFn()).rejects.toBeInstanceOf(AxiosError);

    mocks.getForMe.mockRejectedValue(axiosError(undefined, 'ECONNABORTED'));
    await expect(lastOptions().queryFn()).rejects.toBeInstanceOf(AxiosError);

    expect(mocks.listForMe).not.toHaveBeenCalled();
  });
});

describe('position links such as /training/videos/1 (#1067)', () => {
  const resource = { id: 'r-uuid', title: 'Guide', contentType: 'SOP_GUIDE' };
  const first = {
    id: 'v-uuid-1',
    title: 'First video',
    contentType: 'VIDEO',
    mediaUrl: 'https://signed.example/first.mp4'
  };
  const second = { ...first, id: 'v-uuid-2', title: 'Second video' };

  beforeEach(() => {
    mocks.getForMe.mockReset();
    mocks.listForMe.mockReset();
  });

  it('parses only short positive integers as positions', () => {
    expect(trainingPositionIndex('1')).toBe(0);
    expect(trainingPositionIndex('12')).toBe(11);
    expect(trainingPositionIndex('0')).toBeNull();
    expect(trainingPositionIndex('')).toBeNull();
    expect(
      trainingPositionIndex('3f1c2a9e-8f2b-4d55-9b1a-2c3d4e5f6a7b')
    ).toBeNull();
  });

  it('opens the first catalog video for /training/videos/1', async () => {
    mocks.getForMe.mockRejectedValue(axiosError(400));
    mocks.listForMe.mockResolvedValue({
      data: { items: [resource, first, second], total: 3 }
    });

    useGetTrainingHubDetail('1', true, 'VIDEO');
    await expect(lastOptions().queryFn()).resolves.toMatchObject({
      data: first
    });
  });

  it('opens the second catalog video for /training/videos/2', async () => {
    mocks.getForMe.mockRejectedValue(axiosError(400));
    mocks.listForMe.mockResolvedValue({
      data: { items: [first, resource, second], total: 3 }
    });

    useGetTrainingHubDetail('2', true, 'VIDEO');
    await expect(lastOptions().queryFn()).resolves.toMatchObject({
      data: second
    });
  });

  it('keeps the unavailable state when there is no video at that position', async () => {
    const original = axiosError(400);
    mocks.getForMe.mockRejectedValue(original);
    mocks.listForMe.mockResolvedValue({
      data: { items: [resource, first], total: 2 }
    });

    useGetTrainingHubDetail('2', true, 'VIDEO');
    await expect(lastOptions().queryFn()).rejects.toBe(original);
  });

  it('does not resolve positions without a content type', async () => {
    const original = axiosError(400);
    mocks.getForMe.mockRejectedValue(original);
    mocks.listForMe.mockResolvedValue({ data: { items: [first], total: 1 } });

    useGetTrainingHubDetail('1');
    await expect(lastOptions().queryFn()).rejects.toBe(original);
  });

  it('asks the media endpoint with the resolved id, never the position (#1054)', () => {
    expect(trainingMediaLookupId(undefined)).toBe('');
    expect(trainingMediaLookupId(first as never)).toBe('v-uuid-1');
  });
});

describe('shouldRetryTrainingDetail', () => {
  it('does not retry 404s, auth errors or timeouts', () => {
    expect(shouldRetryTrainingDetail(0, axiosError(404))).toBe(false);
    expect(shouldRetryTrainingDetail(0, axiosError(401))).toBe(false);
    expect(shouldRetryTrainingDetail(0, axiosError(403))).toBe(false);
    expect(
      shouldRetryTrainingDetail(0, axiosError(undefined, 'ECONNABORTED'))
    ).toBe(false);
    expect(shouldRetryTrainingDetail(0, new TimeoutError('read', 10))).toBe(
      false
    );
  });

  it('retries a transient failure once', () => {
    expect(shouldRetryTrainingDetail(0, axiosError(500))).toBe(true);
    expect(shouldRetryTrainingDetail(1, axiosError(500))).toBe(false);
  });
});
