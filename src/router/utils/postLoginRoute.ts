import { isRouteAllowedForRole, normalizeRoutePath } from '@config/routeAccess';
import { consumePostLoginRedirect } from '@constant/authFlow';

/**
 * Reads and clears the pending post-login redirect, honouring it only when it belongs to
 * the app the signing-in role uses. The pending path can be left over from a previous
 * session in the same tab — logging out does not change the URL, so the route guard
 * records the page the previous user was on before bouncing to the login screen.
 *
 * Per-module RBAC is intentionally not checked here: permissions may not have loaded yet,
 * and the route guard re-checks them once they have.
 */
export const consumeSafePostLoginRedirect = (
  roleSlug: string | undefined
): string | null => {
  const pending = consumePostLoginRedirect();
  if (!pending) return null;

  return isRouteAllowedForRole(
    normalizeRoutePath(pending),
    roleSlug?.toUpperCase()
  )
    ? pending
    : null;
};
