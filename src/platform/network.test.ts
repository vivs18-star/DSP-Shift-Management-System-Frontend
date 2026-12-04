// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { isNativePlatform, getStatus, addListener, removeHandle } = vi.hoisted(
  () => ({
    isNativePlatform: vi.fn(),
    getStatus: vi.fn(),
    addListener: vi.fn(),
    removeHandle: vi.fn()
  })
);

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform }
}));

vi.mock('@capacitor/network', () => ({
  Network: { getStatus, addListener }
}));

import { getNetworkOnline, onNetworkChange } from './network';

describe('platform network (web)', () => {
  beforeEach(() => {
    isNativePlatform.mockReturnValue(false);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('reads navigator.onLine', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await expect(getNetworkOnline()).resolves.toBe(false);
    expect(getStatus).not.toHaveBeenCalled();
  });

  it('reports window online/offline events until unsubscribed', () => {
    const callback = vi.fn();
    const unsubscribe = onNetworkChange(callback);

    window.dispatchEvent(new Event('offline'));
    window.dispatchEvent(new Event('online'));
    unsubscribe();
    window.dispatchEvent(new Event('offline'));

    expect(callback.mock.calls).toEqual([[false], [true]]);
  });
});

describe('platform network (native)', () => {
  beforeEach(() => {
    isNativePlatform.mockReturnValue(true);
    addListener.mockResolvedValue({ remove: removeHandle });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('reads the Capacitor network status', async () => {
    getStatus.mockResolvedValue({ connected: true });
    await expect(getNetworkOnline()).resolves.toBe(true);
  });

  it('falls back to navigator.onLine when the plugin fails', async () => {
    getStatus.mockRejectedValue(new Error('not implemented'));
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await expect(getNetworkOnline()).resolves.toBe(false);
  });

  it('forwards plugin status changes and removes the listener once', async () => {
    const callback = vi.fn();
    const unsubscribe = onNetworkChange(callback);

    const listener = addListener.mock.calls[0][1] as (status: {
      connected: boolean;
    }) => void;
    listener({ connected: false });
    expect(callback).toHaveBeenCalledWith(false);

    unsubscribe();
    unsubscribe();
    await Promise.resolve();
    expect(removeHandle).toHaveBeenCalledTimes(1);
  });
});
