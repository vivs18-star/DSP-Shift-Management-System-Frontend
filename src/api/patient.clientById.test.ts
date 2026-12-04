// @vitest-environment jsdom
import { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getPatientById: vi.fn(),
  dbGet: vi.fn(),
  dbPut: vi.fn()
}));

vi.mock('@/db/secureDataBase', () => ({
  secureDB: {
    get: mocks.dbGet,
    put: mocks.dbPut,
    getAll: vi.fn().mockResolvedValue([])
  }
}));

vi.mock('./repositories', () => ({
  patientRepository: { getPatientById: mocks.getPatientById }
}));

vi.mock('.', () => ({
  useQuery: vi.fn(),
  useMutation: vi.fn()
}));

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: vi.fn()
}));

import {
  CLIENT_DETAIL_LOOKUP_TIMEOUT_MS,
  CLIENT_DETAIL_OFFLINE_READ_TIMEOUT_MS,
  CLIENT_DETAIL_REQUEST_TIMEOUT_MS,
  fetchClientById,
  shouldRetryClientById,
  useGetClientById
} from './patient';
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

const setOnline = (online: boolean) =>
  Object.defineProperty(window.navigator, 'onLine', {
    configurable: true,
    get: () => online
  });

describe('fetchClientById (DSP client detail, #1003)', () => {
  beforeEach(() => {
    mocks.getPatientById.mockReset();
    mocks.dbGet.mockReset();
    mocks.dbPut.mockReset();
    setOnline(true);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('bounds the API request with a timeout', async () => {
    mocks.getPatientById.mockResolvedValue({
      data: { data: { id: '1', firstName: 'Isabella' } }
    });
    mocks.dbPut.mockResolvedValue(undefined);

    const result = await fetchClientById('1');

    expect(result).toEqual({ data: { id: '1', firstName: 'Isabella' } });
    expect(mocks.getPatientById).toHaveBeenCalledWith('1', {
      timeout: CLIENT_DETAIL_REQUEST_TIMEOUT_MS
    });
  });

  it('does not wait on caching the client in a hung offline store', async () => {
    mocks.getPatientById.mockResolvedValue({
      data: { data: { id: '1', firstName: 'Isabella' } }
    });
    mocks.dbPut.mockReturnValue(new Promise(() => undefined));

    await expect(fetchClientById('1')).resolves.toEqual({
      data: { id: '1', firstName: 'Isabella' }
    });
  });

  it('falls back to the offline copy when the request fails', async () => {
    mocks.getPatientById.mockRejectedValue(axiosError(undefined, 'ERR_NETWORK'));
    mocks.dbGet.mockResolvedValue({ id: '1', firstName: 'Local' });

    await expect(fetchClientById('1')).resolves.toEqual({
      data: { id: '1', firstName: 'Local' }
    });
    expect(mocks.getPatientById).toHaveBeenCalledTimes(1);
  });

  it('rejects with the request error (e.g. 404) when there is no offline copy', async () => {
    const notFound = axiosError(404);
    mocks.getPatientById.mockRejectedValue(notFound);
    mocks.dbGet.mockResolvedValue(null);

    await expect(fetchClientById('1')).rejects.toBe(notFound);
    // The old code sent the same request a second time here.
    expect(mocks.getPatientById).toHaveBeenCalledTimes(1);
  });

  it('settles instead of hanging when the offline read never answers', async () => {
    vi.useFakeTimers();
    const requestError = axiosError(undefined, 'ECONNABORTED');
    mocks.getPatientById.mockRejectedValue(requestError);
    mocks.dbGet.mockReturnValue(new Promise(() => undefined));

    const pending = fetchClientById('1');
    const assertion = expect(pending).rejects.toBe(requestError);
    await vi.advanceTimersByTimeAsync(CLIENT_DETAIL_OFFLINE_READ_TIMEOUT_MS);
    await assertion;
  });

  it('reads the offline copy when the device is offline', async () => {
    setOnline(false);
    mocks.dbGet.mockResolvedValue({ id: '1', firstName: 'Offline' });

    await expect(fetchClientById('1')).resolves.toEqual({
      data: { id: '1', firstName: 'Offline' }
    });
    expect(mocks.getPatientById).not.toHaveBeenCalled();
  });
});

describe('useGetClientById', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('bounds the whole lookup so the detail page always leaves its skeleton (#1003)', async () => {
    vi.useFakeTimers();
    setOnline(true);
    // e.g. the auth interceptor hangs before axios ever starts its timeout.
    mocks.getPatientById.mockReset();
    mocks.getPatientById.mockReturnValue(new Promise(() => undefined));

    useGetClientById('client-1', true);
    const options = vi.mocked(useQuery).mock.calls.at(-1)?.[0] as unknown as {
      queryFn: () => Promise<unknown>;
      enabled: boolean;
    };
    expect(options.enabled).toBe(true);

    const pending = options.queryFn();
    const assertion = expect(pending).rejects.toBeInstanceOf(TimeoutError);
    await vi.advanceTimersByTimeAsync(CLIENT_DETAIL_LOOKUP_TIMEOUT_MS);
    await assertion;
  });
});

describe('shouldRetryClientById', () => {
  it('does not retry 404s, auth errors or timeouts', () => {
    expect(shouldRetryClientById(0, axiosError(404))).toBe(false);
    expect(shouldRetryClientById(0, axiosError(401))).toBe(false);
    expect(shouldRetryClientById(0, axiosError(undefined, 'ECONNABORTED'))).toBe(
      false
    );
    expect(shouldRetryClientById(0, new TimeoutError('read', 10))).toBe(false);
  });

  it('retries a transient failure once', () => {
    expect(shouldRetryClientById(0, axiosError(500))).toBe(true);
    expect(shouldRetryClientById(1, axiosError(500))).toBe(false);
  });
});
