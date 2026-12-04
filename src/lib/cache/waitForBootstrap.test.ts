import { afterEach, describe, expect, it, vi } from 'vitest';

import { waitForBootstrap } from './waitForBootstrap';

afterEach(() => {
  vi.useRealTimers();
});

const settled = async (promise: Promise<void>) => {
  let done = false;
  void promise.then(() => {
    done = true;
  });
  for (let i = 0; i < 20; i += 1) await Promise.resolve();
  return () => done;
};

describe('waitForBootstrap (blank Current Shift page, #1123)', () => {
  it('mounts right away when the bootstrap allows it', async () => {
    await expect(
      waitForBootstrap(() => Promise.resolve(true))
    ).resolves.toBeUndefined();
  });

  it('still mounts when the bootstrap throws', async () => {
    const onError = vi.fn();
    const failure = new Error('Cache Storage unavailable');
    await waitForBootstrap(() => Promise.reject(failure), { onError });
    expect(onError).toHaveBeenCalledWith(failure);
  });

  it('mounts after the grace period when a requested reload never happens', async () => {
    vi.useFakeTimers();
    const run = waitForBootstrap(() => Promise.resolve(false), {
      reloadGraceMs: 5_000
    });
    const isDone = await settled(run);
    expect(isDone()).toBe(false);

    await vi.advanceTimersByTimeAsync(5_000);
    expect(isDone()).toBe(true);
  });

  it('mounts when the bootstrap never settles', async () => {
    vi.useFakeTimers();
    const run = waitForBootstrap(() => new Promise<boolean>(() => undefined), {
      hangTimeoutMs: 10_000
    });
    const isDone = await settled(run);
    expect(isDone()).toBe(false);

    await vi.advanceTimersByTimeAsync(10_000);
    expect(isDone()).toBe(true);
  });
});
