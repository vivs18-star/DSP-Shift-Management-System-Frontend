// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  listForMe: vi.fn(),
  userId: 'dsp-1'
}));

vi.mock('./repositories/announcement', () => ({
  announcementRepository: { listForMe: mocks.listForMe }
}));

vi.mock('@redux/store', () => ({
  store: { getState: () => ({ user: { id: mocks.userId } }) }
}));

vi.mock('.', () => ({
  useQuery: vi.fn(),
  useMutation: vi.fn()
}));

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: vi.fn()
}));

import { useGetMyAnnouncements } from './announcements';
import {
  clearCachedMyAnnouncements,
  readCachedMyAnnouncements,
  writeCachedMyAnnouncements
} from './utils/myAnnouncementsCache';

import { useQuery } from '.';

type CapturedOptions = {
  queryFn: () => Promise<{ data: unknown }>;
  initialData: () => unknown;
  initialDataUpdatedAt: () => number | undefined;
};

const lastOptions = () =>
  vi.mocked(useQuery).mock.calls.at(-1)?.[0] as unknown as CapturedOptions;

const row = { id: 'a1', title: 'Staff meeting Friday', imageUrl: null };

beforeEach(() => {
  mocks.userId = 'dsp-1';
  mocks.listForMe.mockReset();
  vi.mocked(useQuery).mockClear();
  useGetMyAnnouncements();
});

afterEach(() => {
  clearCachedMyAnnouncements();
});

describe('useGetMyAnnouncements tab cache (#1055)', () => {
  it('starts with no data when this tab has not loaded the feed yet', () => {
    expect(lastOptions().initialData()).toBeUndefined();
    expect(lastOptions().initialDataUpdatedAt()).toBeUndefined();
  });

  it('saves a successful feed for the signed-in user', async () => {
    mocks.listForMe.mockResolvedValue({ success: true, data: [row] });
    await expect(lastOptions().queryFn()).resolves.toMatchObject({
      data: [row]
    });
    expect(readCachedMyAnnouncements('dsp-1')?.rows).toEqual([row]);
  });

  it('does not save a failed load', async () => {
    mocks.listForMe.mockRejectedValue(new Error('server'));
    await expect(lastOptions().queryFn()).rejects.toThrow('server');
    expect(readCachedMyAnnouncements('dsp-1')).toBeNull();
  });

  it('seeds the card with the saved feed, dated so it is refetched', () => {
    writeCachedMyAnnouncements('dsp-1', [row], 1_000);
    const now = vi.spyOn(Date, 'now').mockReturnValue(2_000);
    try {
      expect(lastOptions().initialData()).toEqual([row]);
      expect(lastOptions().initialDataUpdatedAt()).toBe(1_000);
    } finally {
      now.mockRestore();
    }
  });

  it('never seeds another user with the saved feed', () => {
    writeCachedMyAnnouncements('dsp-1', [row]);
    mocks.userId = 'dsp-2';
    expect(lastOptions().initialData()).toBeUndefined();
  });
});
