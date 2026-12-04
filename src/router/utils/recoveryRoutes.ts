import { USER_ROLE } from '@api/types/user.dto';
import { getDefaultRouteByRole } from '@config/defaultRoutes';
import { getDefaultRouteForUser } from '@config/routeAccess';
import { ROUTES } from '@constant/routesPath';

import type { PermissionsMap, UserState } from '@redux/ducks/user';

type RecoveryUser = Pick<UserState, 'id' | 'token' | 'role'> & {
  permissions?: PermissionsMap | null;
};

/**
 * Where the 404 page's "Go To Dashboard" button sends the user. Signed-in users go
 * straight to their role's landing page (never back through `/`, which used to leave
 * them on the 404 screen); signed-out users go to the login screen.
 *
 * Permissions are not persisted across reloads, so a hard refresh onto an unknown URL
 * has none yet: then the role's static home is used and the route guard refines it
 * once the permissions have loaded.
 */
export const getNotFoundRecoveryPath = (user: RecoveryUser): string => {
  // The access token is not persisted in Redux, so right after a hard reload onto an
  // unknown URL a signed-in user only has their persisted id. Send them to their
  // dashboard anyway: the route guard restores the token (or bounces to login).
  const mayBeSignedIn = !!user.token || !!user.id;
  if (!mayBeSignedIn) return ROUTES.LOGIN.path;

  // With no role yet the admin home is used; the route guard loads the role and
  // forwards to the right dashboard.
  const roleSlug = user.role?.slug?.toUpperCase();
  if (user.permissions == null) {
    return getDefaultRouteByRole(roleSlug ?? '');
  }
  return getDefaultRouteForUser(roleSlug, user.permissions);
};

/** How long the 404 page waits for the client-side navigation before reloading. */
export const NOT_FOUND_HARD_NAVIGATION_DELAY_MS = 1000;

type LeaveNotFoundDeps = {
  navigate: (
    to: string,
    options: { replace: boolean; flushSync: boolean }
  ) => unknown;
  /** Whether the 404 page is still on screen. */
  isStillShown: () => boolean;
  hardNavigate: (to: string) => void;
  schedule: (callback: () => void, delayMs: number) => unknown;
};

/**
 * Leaves the 404 page for `target`. The router navigation is tried first; if the
 * 404 page is still on screen shortly afterwards (the navigation threw, never
 * committed, or React kept the old screen while the next one was loading), a full
 * page load of `target` is done instead, so "Go To Dashboard" can never leave the
 * user on the 404 screen. A full load keeps the session: the tokens and the profile
 * are restored from storage on boot.
 *
 * The router navigation is flushed synchronously (`flushSync`) instead of being run
 * as a React transition: in a transition React keeps the 404 screen on display
 * until every lazy chunk of the dashboard has loaded, so a click on "Go To
 * Dashboard" looked like it did nothing. Flushed, the 404 page is replaced at once
 * (by the dashboard's loading skeleton while it loads).
 */
export const leaveNotFoundPage = (
  target: string,
  deps: LeaveNotFoundDeps
): void => {
  try {
    deps.navigate(target, { replace: true, flushSync: true });
  } catch {
    deps.hardNavigate(target);
    return;
  }

  deps.schedule(() => {
    if (deps.isStillShown()) {
      deps.hardNavigate(target);
    }
  }, NOT_FOUND_HARD_NAVIGATION_DELAY_MS);
};

/**
 * `/clients` (and `/clients/:id`) is a short alias for the clients list. DSPs own a
 * "My Clients" list; every other role uses Client Management in the admin portal.
 * The route guard on the target still enforces role and module access.
 */
export const getClientsAliasPath = (
  roleSlug: string | undefined | null,
  clientId?: string
): string => {
  const isDsp = roleSlug?.toUpperCase() === USER_ROLE.DSP;
  const id = clientId?.trim();

  if (isDsp) {
    return id
      ? `${ROUTES.CLIENTS.path}/${encodeURIComponent(id)}`
      : ROUTES.CLIENTS.path;
  }

  return id
    ? `${ROUTES.ADMIN_CLIENT_MANAGEMENT.path}/${encodeURIComponent(id)}/view`
    : ROUTES.ADMIN_CLIENT_MANAGEMENT.path;
};
