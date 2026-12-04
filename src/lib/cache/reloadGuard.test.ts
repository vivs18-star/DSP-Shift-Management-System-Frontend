import { describe, expect, it } from 'vitest';

import {
  canAttemptReload,
  markReloadAttempt,
  RELOAD_GUARD_WINDOW_MS
} from './reloadGuard';

const createStorage = () => {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    }
  };
};

const KEY = 'rg-chunk-reload-attempted';

describe('reloadGuard (#1071)', () => {
  it('allows the first reload attempt', () => {
    expect(canAttemptReload(KEY, { storage: createStorage(), now: 1_000 })).toBe(
      true
    );
  });

  it('blocks a second attempt right after the first, so reloads cannot loop', () => {
    const storage = createStorage();
    markReloadAttempt(KEY, { storage, now: 1_000 });
    expect(canAttemptReload(KEY, { storage, now: 5_000 })).toBe(false);
  });

  it('lets a later deploy in the same tab recover again', () => {
    const storage = createStorage();
    markReloadAttempt(KEY, { storage, now: 1_000 });
    expect(
      canAttemptReload(KEY, {
        storage,
        now: 1_000 + RELOAD_GUARD_WINDOW_MS
      })
    ).toBe(true);
  });

  it('does not let the old session-long flag block recovery forever', () => {
    const storage = createStorage();
    storage.setItem(KEY, '1');
    expect(canAttemptReload(KEY, { storage, now: Date.now() })).toBe(true);
  });

  it('ignores timestamps from the future and unreadable storage', () => {
    const storage = createStorage();
    markReloadAttempt(KEY, { storage, now: 10_000 });
    expect(canAttemptReload(KEY, { storage, now: 5_000 })).toBe(true);

    const throwing = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      }
    };
    expect(canAttemptReload(KEY, { storage: throwing })).toBe(true);
    expect(() => markReloadAttempt(KEY, { storage: throwing })).not.toThrow();
    expect(canAttemptReload(KEY, { storage: null })).toBe(true);
  });
});
