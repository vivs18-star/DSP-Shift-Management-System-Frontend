import { USER_ROLE } from '@api/types/user.dto';
import {
  POST_LOGIN_REDIRECT_KEY,
  setPostLoginRedirect
} from '@constant/authFlow';
import { ROUTES } from '@constant/routesPath';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getUnAuthenticatedRouteRedirect } from './unAuthenticatedRouteRedirect';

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

describe('getUnAuthenticatedRouteRedirect', () => {
  beforeEach(() => {
    sessionStore.clear();
  });

  it('renders the sign-in page for a signed-out visitor', () => {
    expect(
      getUnAuthenticatedRouteRedirect({
        isAuthenticated: false,
        pathname: ROUTES.LOGIN.path,
        roleSlug: undefined
      })
    ).toBeNull();
  });

  it('keeps the sign-in page reachable with an active session', () => {
    expect(
      getUnAuthenticatedRouteRedirect({
        isAuthenticated: true,
        pathname: ROUTES.LOGIN.path,
        roleSlug: USER_ROLE.DSP
      })
    ).toBeNull();
  });

  it('keeps the sign-in page reachable with a trailing slash', () => {
    expect(
      getUnAuthenticatedRouteRedirect({
        isAuthenticated: true,
        pathname: `${ROUTES.LOGIN.path}/`,
        roleSlug: USER_ROLE.DSP
      })
    ).toBeNull();
  });

  it('still honours a pending safe post-login redirect for a signed-in user', () => {
    setPostLoginRedirect(ROUTES.DSP_CURRENT_SHIFT.path);

    expect(
      getUnAuthenticatedRouteRedirect({
        isAuthenticated: true,
        pathname: ROUTES.LOGIN.path,
        roleSlug: USER_ROLE.DSP
      })
    ).toBe(ROUTES.DSP_CURRENT_SHIFT.path);
    expect(sessionStorage.getItem(POST_LOGIN_REDIRECT_KEY)).toBeNull();
  });

  it('sends a signed-in user away from other guest-only pages', () => {
    expect(
      getUnAuthenticatedRouteRedirect({
        isAuthenticated: true,
        pathname: ROUTES.FORGET_PASSWORD.path,
        roleSlug: USER_ROLE.DSP
      })
    ).toBe(ROUTES.DEFAULT.path);
  });
});
