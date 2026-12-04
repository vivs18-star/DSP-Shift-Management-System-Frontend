import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  applyPendingAppUpdate,
  hasDirtyAppForms,
  isAppUpdatePending,
  setAppFormDirty,
  signalAppUpdateAvailable,
  subscribeAppUpdatePending
} from './appUpdate';

describe('appUpdate', () => {
  afterEach(() => {
    setAppFormDirty('test', false);
  });

  it('signals pending without applying until applyPendingAppUpdate', async () => {
    const listener = vi.fn();
    const unsubscribe = subscribeAppUpdatePending(listener);
    expect(listener).toHaveBeenCalledWith(false);

    signalAppUpdateAvailable();
    expect(isAppUpdatePending()).toBe(true);
    expect(listener).toHaveBeenCalledWith(true);

    const purge = vi.fn(async () => undefined);
    await applyPendingAppUpdate(purge);
    expect(purge).toHaveBeenCalledOnce();
    expect(isAppUpdatePending()).toBe(false);

    unsubscribe();
  });

  it('tracks dirty forms for the idle gate', () => {
    expect(hasDirtyAppForms()).toBe(false);
    setAppFormDirty('test', true);
    expect(hasDirtyAppForms()).toBe(true);
    setAppFormDirty('test', false);
    expect(hasDirtyAppForms()).toBe(false);
  });
});
