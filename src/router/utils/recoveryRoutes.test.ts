import { USER_ROLE } from '@api/types/user.dto';
import { ROUTES } from '@constant/routesPath';
import { describe, expect, it, vi } from 'vitest';

import {
  NOT_FOUND_HARD_NAVIGATION_DELAY_MS,
  getClientsAliasPath,
  getNotFoundRecoveryPath,
  leaveNotFoundPage
} from './recoveryRoutes';

vi.mock('@constant/routesPath', () => ({
  ROUTES: new Proxy(
    {},
    {
      get: (_, routeName) => ({ path: `/${String(routeName)}` })
    }
  )
}));

const fullAccess = {
  canView: true,
  canCreate: true,
  canEdit: true,
  canDelete: true
};

const signedIn = (slug: string) => ({
  id: 'user-1',
  token: 'token',
  role: { id: 'role-1', name: slug, slug }
});

describe('getNotFoundRecoveryPath', () => {
  it('never sends a signed-in user back to `/` (which left them on the 404 page)', () => {
    for (const slug of [
      USER_ROLE.DSP,
      USER_ROLE.CARE_COORDINATOR,
      USER_ROLE.ADMIN,
      USER_ROLE.SUPERADMIN,
      USER_ROLE.FAMILY
    ]) {
      expect(getNotFoundRecoveryPath(signedIn(slug))).not.toBe(
        ROUTES.DEFAULT.path
      );
    }
  });

  it('sends a care coordinator to the supervisor dashboard', () => {
    expect(
      getNotFoundRecoveryPath(signedIn(USER_ROLE.CARE_COORDINATOR.toLowerCase()))
    ).toBe(ROUTES.SUPERVISOR_DASHBOARD.path);
  });

  it('sends a DSP to the DSP main page', () => {
    expect(getNotFoundRecoveryPath(signedIn('dsp'))).toBe(ROUTES.DSP_MAIN.path);
  });

  it('uses the admin role home before permissions have loaded', () => {
    expect(getNotFoundRecoveryPath(signedIn('admin'))).toBe(
      ROUTES.ADMIN_DASHBOARD.path
    );
  });

  it('uses the first permitted module once admin permissions are known', () => {
    expect(
      getNotFoundRecoveryPath({
        ...signedIn('admin'),
        permissions: { CLIENTS: fullAccess }
      })
    ).toBe(ROUTES.ADMIN_CLIENT_MANAGEMENT.path);
  });

  it('sends a signed-out visitor to the login page', () => {
    expect(
      getNotFoundRecoveryPath({ id: '', token: undefined, role: null })
    ).toBe(ROUTES.LOGIN.path);
  });

  it('leaves the 404 page right after a reload, before the token is restored', () => {
    expect(
      getNotFoundRecoveryPath({
        id: 'user-1',
        token: undefined,
        role: { id: 'role-1', name: 'Care Coordinator', slug: 'CARE_COORDINATOR' }
      })
    ).toBe(ROUTES.SUPERVISOR_DASHBOARD.path);
  });

  it('still leaves the 404 page when the role has not loaded yet', () => {
    const path = getNotFoundRecoveryPath({
      id: 'user-1',
      token: 'token',
      role: null
    });
    expect(path).not.toBe(ROUTES.LOGIN.path);
    expect(path).not.toBe(ROUTES.DEFAULT.path);
    expect(path).not.toBe(ROUTES.NO_ACCESS.path);
  });
});

describe('leaveNotFoundPage', () => {
  const setup = (overrides: {
    navigate?: () => unknown;
    isStillShown?: () => boolean;
  }) => {
    const scheduled: Array<{ callback: () => void; delayMs: number }> = [];
    const deps = {
      navigate: vi.fn(overrides.navigate ?? (() => undefined)),
      isStillShown: vi.fn(overrides.isStillShown ?? (() => false)),
      hardNavigate: vi.fn(),
      schedule: vi.fn((callback: () => void, delayMs: number) => {
        scheduled.push({ callback, delayMs });
      })
    };
    return { deps, scheduled };
  };

  it('navigates in the app and does not reload once the 404 page is gone', () => {
    const { deps, scheduled } = setup({ isStillShown: () => false });

    leaveNotFoundPage('/admin/dashboard', deps);

    expect(deps.navigate).toHaveBeenCalledWith('/admin/dashboard', {
      replace: true,
      flushSync: true
    });
    expect(scheduled).toHaveLength(1);
    expect(scheduled[0].delayMs).toBe(NOT_FOUND_HARD_NAVIGATION_DELAY_MS);
    scheduled[0].callback();
    expect(deps.hardNavigate).not.toHaveBeenCalled();
  });

  it('flushes the navigation so the 404 page is not held during a transition', () => {
    const { deps } = setup({});

    leaveNotFoundPage('/dsp/main', deps);

    expect(deps.navigate).toHaveBeenCalledWith(
      '/dsp/main',
      expect.objectContaining({ replace: true, flushSync: true })
    );
  });

  it('loads the dashboard directly when the 404 page is still on screen', () => {
    const { deps, scheduled } = setup({ isStillShown: () => true });

    leaveNotFoundPage('/supervisor/dashboard', deps);
    scheduled[0].callback();

    expect(deps.hardNavigate).toHaveBeenCalledWith('/supervisor/dashboard');
  });

  it('loads the dashboard directly when the router navigation throws', () => {
    const { deps, scheduled } = setup({
      navigate: () => {
        throw new Error('navigation failed');
      }
    });

    leaveNotFoundPage('/dsp/main', deps);

    expect(deps.hardNavigate).toHaveBeenCalledWith('/dsp/main');
    expect(scheduled).toHaveLength(0);
  });
});

describe('getClientsAliasPath', () => {
  it('maps /clients to Client Management for admin portal roles', () => {
    expect(getClientsAliasPath('admin')).toBe(
      ROUTES.ADMIN_CLIENT_MANAGEMENT.path
    );
    expect(getClientsAliasPath('CARE_COORDINATOR')).toBe(
      ROUTES.ADMIN_CLIENT_MANAGEMENT.path
    );
    expect(getClientsAliasPath('SUPERADMIN')).toBe(
      ROUTES.ADMIN_CLIENT_MANAGEMENT.path
    );
  });

  it('maps /clients/:id to the admin client view', () => {
    expect(getClientsAliasPath('ADMIN', 'abc-123')).toBe(
      `${ROUTES.ADMIN_CLIENT_MANAGEMENT.path}/abc-123/view`
    );
  });

  it('maps /clients to My Clients for DSPs', () => {
    expect(getClientsAliasPath('dsp')).toBe(ROUTES.CLIENTS.path);
    expect(getClientsAliasPath('DSP', 'abc-123')).toBe(
      `${ROUTES.CLIENTS.path}/abc-123`
    );
  });
});
