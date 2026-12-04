import { beforeEach, describe, expect, it, vi } from 'vitest';

import { logoutGuard } from './logoutGuard';

describe('logoutGuard', () => {
  beforeEach(() => logoutGuard.close());

  it('starts closed with nothing pending', () => {
    expect(logoutGuard.getState()).toEqual({
      open: false,
      pendingCount: 0,
      rejectedCount: 0
    });
  });

  it('notifies subscribers when it opens', () => {
    const listener = vi.fn();
    logoutGuard.subscribe(listener);

    logoutGuard.open(3, 1);

    expect(listener).toHaveBeenCalledWith({
      open: true,
      pendingCount: 3,
      rejectedCount: 1
    });
    expect(logoutGuard.getState()).toEqual({
      open: true,
      pendingCount: 3,
      rejectedCount: 1
    });
  });

  it('stops notifying once unsubscribed', () => {
    const listener = vi.fn();
    const unsubscribe = logoutGuard.subscribe(listener);
    unsubscribe();

    logoutGuard.open(1);

    expect(listener).not.toHaveBeenCalled();
  });

  it('updates both counts while open', () => {
    logoutGuard.open(3, 2);
    logoutGuard.setCounts(1, 2);

    expect(logoutGuard.getState()).toEqual({
      open: true,
      pendingCount: 1,
      rejectedCount: 2
    });
  });

  it('ignores a count update while closed', () => {
    // A sync finishing after the caregiver cancelled must not reopen the modal.
    logoutGuard.setCounts(5, 1);

    expect(logoutGuard.getState()).toEqual({
      open: false,
      pendingCount: 0,
      rejectedCount: 0
    });
  });

  it('resets the count when closed', () => {
    logoutGuard.open(2, 1);
    logoutGuard.close();

    expect(logoutGuard.getState()).toEqual({
      open: false,
      pendingCount: 0,
      rejectedCount: 0
    });
  });
});
