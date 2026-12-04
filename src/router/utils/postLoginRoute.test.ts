import { USER_ROLE } from '@api/types/user.dto';
import {
  POST_LOGIN_REDIRECT_KEY,
  setPostLoginRedirect
} from '@constant/authFlow';
import { ROUTES } from '@constant/routesPath';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { consumeSafePostLoginRedirect } from './postLoginRoute';

vi.mock('@constant/routesPath', () => ({
  ROUTES: new Proxy(
    {},
    {
      get: (_, routeName) => ({ path: `/${String(routeName)}` })
    }
  )
}));

const sessionStore = new Map<string, string>();
vi.stubGlobal('sessionStorage', {
  getItem: (key: string) => sessionStore.get(key) ?? null,
  setItem: (key: string, value: string) => void sessionStore.set(key, value),
  removeItem: (key: string) => void sessionStore.delete(key),
  clear: () => sessionStore.clear()
});

describe('consumeSafePostLoginRedirect', () => {
  beforeEach(() => {
    sessionStore.clear();
  });

  it('drops an admin path left behind by the previous session when a DSP logs in', () => {
    setPostLoginRedirect(ROUTES.ADMIN_DASHBOARD.path);

    expect(consumeSafePostLoginRedirect(USER_ROLE.DSP)).toBeNull();
    expect(sessionStorage.getItem(POST_LOGIN_REDIRECT_KEY)).toBeNull();
  });

  it('drops a DSP path left behind by the previous session when an admin logs in', () => {
    setPostLoginRedirect(ROUTES.DSP_MAIN.path);

    expect(consumeSafePostLoginRedirect(USER_ROLE.ADMIN)).toBeNull();
  });

  it('keeps a redirect that belongs to the role signing in', () => {
    setPostLoginRedirect(ROUTES.DSP_CURRENT_SHIFT.path);

    expect(consumeSafePostLoginRedirect(USER_ROLE.DSP)).toBe(
      ROUTES.DSP_CURRENT_SHIFT.path
    );
  });

  it('keeps an admin redirect before per-module permissions are known', () => {
    setPostLoginRedirect(ROUTES.ADMIN_VISITS.path);

    expect(consumeSafePostLoginRedirect(USER_ROLE.ADMIN)).toBe(
      ROUTES.ADMIN_VISITS.path
    );
  });

  it('accepts a lowercase role slug', () => {
    setPostLoginRedirect(ROUTES.DSP_MAIN.path);

    expect(consumeSafePostLoginRedirect('dsp')).toBe(ROUTES.DSP_MAIN.path);
  });

  it('preserves the query string of an allowed redirect', () => {
    setPostLoginRedirect(`${ROUTES.DSP_MAIN.path}?tab=schedule`);

    expect(consumeSafePostLoginRedirect(USER_ROLE.DSP)).toBe(
      `${ROUTES.DSP_MAIN.path}?tab=schedule`
    );
  });

  it('returns null when nothing is pending', () => {
    expect(consumeSafePostLoginRedirect(USER_ROLE.DSP)).toBeNull();
  });
});
