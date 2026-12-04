// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { NewShiftSchemaType } from '@/types/index';

const getUnsyncedForms = vi.fn();
const clearDatabase = vi.fn();
const assign = vi.fn();

vi.mock('@/db', async () => {
  const actual = await vi.importActual<typeof import('@/db')>('@/db');
  return { ...actual, getUnsyncedForms };
});
vi.mock('@/db/secureDataBase', () => ({ secureDB: { clearDatabase } }));
vi.mock('@api/QueryProvider', () => ({ queryClient: { clear: vi.fn() } }));
vi.mock('@api/aiAnalytics', () => ({ clearAiAnalyticsSession: vi.fn() }));
vi.mock('@api/repositories/helpChat', () => ({
  helpChatRepository: { endSession: vi.fn() }
}));
vi.mock('@api/sessionLoginPath', () => ({ LOGIN_PATH: '/login' }));
vi.mock('@api/tokenStorage', () => ({
  tokenStorage: { clearTokens: vi.fn() }
}));
vi.mock('@constant/authFlow', () => ({ markIntentionalLogout: vi.fn() }));
vi.mock('@redux/dispatch/user.dispatch', () => ({
  dispatchClearUser: vi.fn()
}));

const { handleLogout } = await import('./index');
const { logoutGuard } = await import('../logoutGuard');

const shift = (over: Partial<NewShiftSchemaType> = {}) =>
  ({ synced: 0, ...over }) as NewShiftSchemaType;

describe('handleLogout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    logoutGuard.close();
    Object.defineProperty(window, 'location', {
      value: { assign },
      writable: true
    });
  });

  it('logs out normally when nothing is waiting to sync', async () => {
    getUnsyncedForms.mockResolvedValue([]);

    await handleLogout();

    expect(clearDatabase).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledWith('/login');
    expect(logoutGuard.getState().open).toBe(false);
  });

  it('blocks logout and opens the guard when shifts are pending', async () => {
    getUnsyncedForms.mockResolvedValue([shift(), shift()]);

    await handleLogout();

    // The whole point: offline work must survive the logout.
    expect(clearDatabase).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
    expect(logoutGuard.getState()).toEqual({
      open: true,
      pendingCount: 2,
      rejectedCount: 0
    });
  });

  it('warns before deleting a shift the server already rejected', async () => {
    getUnsyncedForms.mockResolvedValue([
      shift({
        syncRejection: { reason: 'Shift overlaps', rejectedAt: 'now' }
      })
    ]);

    await handleLogout();

    expect(clearDatabase).not.toHaveBeenCalled();
    expect(logoutGuard.getState()).toEqual({
      open: true,
      pendingCount: 0,
      rejectedCount: 1
    });
  });

  it('counts waiting rows and rejected rows separately', async () => {
    getUnsyncedForms.mockResolvedValue([
      shift(),
      shift({ syncRejection: { reason: 'rejected', rejectedAt: 'now' } }),
      shift()
    ]);

    await handleLogout();

    expect(logoutGuard.getState()).toEqual({
      open: true,
      pendingCount: 2,
      rejectedCount: 1
    });
  });

  it('logs out rather than trapping the user when the queue cannot be read', async () => {
    getUnsyncedForms.mockRejectedValue(new Error('IndexedDB unavailable'));

    await handleLogout();

    expect(clearDatabase).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledWith('/login');
  });
});
