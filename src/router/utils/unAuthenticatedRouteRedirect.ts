import { ROUTES } from '@constant/routesPath';

import { consumeSafePostLoginRedirect } from './postLoginRoute';

type UnAuthenticatedRouteRedirectInput = {
  isAuthenticated: boolean;
  pathname: string;
  roleSlug: string | undefined;
};

/**
 * Where a guest-only route (login, forgot password, verification, ...) sends
 * the visitor, or `null` to render the page.
 *
 * - Signed-out visitors always see the page.
 * - Signed-in visitors with a pending safe post-login redirect go there.
 * - The sign-in page stays reachable with an active session, so someone can
 *   sign in again (another account, or QA re-checking the form) without
 *   having to sign out first; signing in replaces the current session.
 * - Every other guest-only page sends a signed-in visitor to the app.
 */
export const getUnAuthenticatedRouteRedirect = ({
  isAuthenticated,
  pathname,
  roleSlug
}: UnAuthenticatedRouteRedirectInput): string | null => {
  if (!isAuthenticated) return null;

  const pendingRedirect = consumeSafePostLoginRedirect(roleSlug);
  if (pendingRedirect) return pendingRedirect;

  if (isLoginPath(pathname)) return null;

  return ROUTES.DEFAULT.path;
};

const isLoginPath = (pathname: string) => {
  const trimmed =
    pathname.length > 1 && pathname.endsWith('/')
      ? pathname.slice(0, -1)
      : pathname;
  return trimmed === ROUTES.LOGIN.path;
};
